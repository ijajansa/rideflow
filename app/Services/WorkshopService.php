<?php
namespace App\Services;

use App\Models\Bike;
use App\Models\PartStockMovement;
use App\Models\ServiceJob;
use App\Models\ServiceJobEvent;
use App\Models\ServiceJobItem;
use App\Models\SparePart;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Phase 7 workshop core: stock ledger movements (with negative-stock guard),
 * job-card estimate/bill math, lifecycle transitions with the estimate
 * approval gate, and rental-bike maintenance sync.
 *
 * Money rule everywhere: unit prices are ex-GST, GST % is per line,
 * line_total = qty*price + GST. Header totals are sums of lines.
 */
class WorkshopService {
    public static function lineMath(int $qty, float $unitPrice, float $gstPercent): array {
        $subtotal = round($qty * $unitPrice, 2);
        $gst = round($subtotal * $gstPercent / 100, 2);
        return ['line_subtotal' => $subtotal, 'line_gst' => $gst, 'line_total' => round($subtotal + $gst, 2)];
    }

    /** Deduct (negative $qtyChange) or add stock, writing a ledger row. Caller wraps in a transaction. */
    public function moveStock(SparePart $part, int $qtyChange, string $type, array $meta = []): PartStockMovement {
        $locked = SparePart::whereKey($part->id)->lockForUpdate()->firstOrFail();
        $after = $locked->stock_qty + $qtyChange;
        if ($after < 0) {
            throw ValidationException::withMessages(['qty' =>
                "Not enough stock for {$locked->name} ({$locked->sku}) — only {$locked->stock_qty} {$locked->unit} in stock."]);
        }
        $locked->update(['stock_qty' => $after]);
        $part->stock_qty = $after;
        return PartStockMovement::create([
            'spare_part_id' => $locked->id, 'store_id' => $locked->store_id, 'type' => $type,
            'qty_change' => $qtyChange, 'qty_after' => $after,
            'unit_cost' => $meta['unit_cost'] ?? null, 'supplier' => $meta['supplier'] ?? null,
            'invoice_no' => $meta['invoice_no'] ?? null, 'reason' => $meta['reason'] ?? null,
            'reference' => $meta['reference'] ?? null, 'created_by' => $meta['created_by'] ?? null,
        ]);
    }

    /** Recompute labour/parts/GST/grand totals + payment status from job items. */
    public function recalcJob(ServiceJob $job): ServiceJob {
        $items = $job->items()->get();
        $labour = round($items->where('kind', 'labour')->sum(fn($i) => (float) $i->line_subtotal), 2);
        $parts = round($items->where('kind', 'part')->sum(fn($i) => (float) $i->line_subtotal), 2);
        $gst = round($items->sum(fn($i) => (float) $i->line_gst), 2);
        $grand = round($labour + $parts + $gst, 2);
        $paid = (float) $job->amount_paid;
        $job->forceFill([
            'labour_total' => $labour, 'parts_total' => $parts, 'gst_total' => $gst, 'grand_total' => $grand,
            'payment_status' => $grand > 0 && $paid >= $grand ? 'paid' : ($paid > 0 ? 'partial' : 'pending'),
        ])->save();
        return $job->refresh();
    }

    public function addLabourLine(ServiceJob $job, string $description, int $qty, float $unitPrice, float $gstPercent = 18, bool $additional = false): ServiceJobItem {
        return DB::transaction(function () use ($job, $description, $qty, $unitPrice, $gstPercent, $additional) {
            $item = $job->items()->create([
                'kind' => 'labour', 'description' => $description, 'qty' => $qty,
                'unit_price' => $unitPrice, 'gst_percent' => $gstPercent,
                ...self::lineMath($qty, $unitPrice, $gstPercent),
                'is_additional' => $additional || $this->isPostApproval($job),
            ]);
            $this->afterItemChange($job, $item);
            $this->recalcJob($job);
            return $item;
        });
    }

    /** Add a part from inventory: snapshot bill price + deduct stock immediately (reserved for the job). */
    public function addPartLine(ServiceJob $job, SparePart $part, int $qty, ?float $unitPrice = null, bool $additional = false, ?int $actorId = null): ServiceJobItem {
        return DB::transaction(function () use ($job, $part, $qty, $unitPrice, $additional, $actorId) {
            $price = $unitPrice ?? (float) $part->selling_price;
            $this->moveStock($part, -$qty, 'job_use', [
                'reference' => $job->job_code, 'created_by' => $actorId,
                'reason' => "Used on job card {$job->job_code} ({$job->vehicle_registration})",
            ]);
            $item = $job->items()->create([
                'kind' => 'part', 'spare_part_id' => $part->id,
                'description' => $part->name, 'sku_snapshot' => $part->sku, 'qty' => $qty,
                'unit_price' => $price, 'gst_percent' => (float) $part->gst_percent,
                ...self::lineMath($qty, $price, (float) $part->gst_percent),
                'is_additional' => $additional || $this->isPostApproval($job),
                'stock_deducted' => true,
            ]);
            $this->afterItemChange($job, $item);
            $this->recalcJob($job);
            return $item;
        });
    }

    /** Remove a line; a deducted part goes back to stock with a ledger row. */
    public function removeItem(ServiceJob $job, ServiceJobItem $item, ?int $actorId = null): void {
        DB::transaction(function () use ($job, $item, $actorId) {
            if ($item->kind === 'part' && $item->stock_deducted && $item->spare_part_id) {
                $part = SparePart::find($item->spare_part_id);
                if ($part) $this->moveStock($part, $item->qty, 'job_return', [
                    'reference' => $job->job_code, 'created_by' => $actorId,
                    'reason' => "Removed from job card {$job->job_code} — back to stock",
                ]);
            }
            $item->delete();
            if ($job->estimate_status === 'rejected') $job->update(['estimate_status' => 'pending']);
            $this->recalcJob($job);
        });
    }

    private function isPostApproval(ServiceJob $job): bool {
        return $job->estimate_status === 'approved'
            && in_array($job->status, ['approved', 'in_progress', 'quality_check', 'ready'], true);
    }

    /** Any line added after approval is additional work: customer must re-approve before progress. */
    private function afterItemChange(ServiceJob $job, ServiceJobItem $item): void {
        if ($item->is_additional && $job->estimate_status === 'approved') {
            $job->update(['needs_reapproval' => true]);
            $this->event($job, 'reapproval_needed', "Additional work added ({$item->description}) — waiting for customer re-approval.");
        } elseif ($job->estimate_status === 'rejected') {
            $job->update(['estimate_status' => 'pending']);
        }
    }

    public function event(ServiceJob $job, string $status, ?string $note = null, ?int $actorId = null): ServiceJobEvent {
        return ServiceJobEvent::create([
            'service_job_id' => $job->id, 'status' => $status, 'note' => $note, 'created_by' => $actorId,
        ]);
    }

    /** Customer (frontend) or counter approves the estimate / additional work. */
    public function approveEstimate(ServiceJob $job, string $by, ?int $actorId = null): ServiceJob {
        if (!in_array($job->status, ['inspection', 'approved', 'in_progress', 'quality_check'], true)) {
            throw ValidationException::withMessages(['estimate' => 'This job card is not waiting for estimate approval.']);
        }
        if ($job->items()->count() === 0) {
            throw ValidationException::withMessages(['estimate' => 'Add at least one labour or part line before approval.']);
        }
        $job->update([
            'estimate_status' => 'approved', 'needs_reapproval' => false,
            'estimate_approved_at' => now(), 'estimate_approved_by' => $by,
            'status' => $job->status === 'inspection' ? 'approved' : $job->status,
        ]);
        $this->event($job, 'estimate_approved',
            ($by === 'customer' ? 'Estimate approved by customer' : 'Estimate approved at counter')
            . ' — ₹' . number_format((float) $job->grand_total, 2) . ' incl. GST.', $actorId);
        return $job->refresh();
    }

    public function rejectEstimate(ServiceJob $job, ?int $actorId = null): ServiceJob {
        if ($job->status !== 'inspection') {
            throw ValidationException::withMessages(['estimate' => 'Only an estimate under inspection can be rejected.']);
        }
        $job->update(['estimate_status' => 'rejected', 'needs_reapproval' => false]);
        $this->event($job, 'estimate_rejected', 'Estimate rejected by customer — workshop to revise.', $actorId);
        return $job->refresh();
    }

    /**
     * Move a job card through its lifecycle. The gate: work (in_progress)
     * cannot start until the estimate is approved and no additional work is
     * waiting for re-approval. Delivery/cancel syncs the rental bike back.
     */
    public function transition(ServiceJob $job, string $to, ?int $actorId = null, ?string $note = null): ServiceJob {
        $allowed = ServiceJob::TRANSITIONS[$job->status] ?? [];
        if (!in_array($to, $allowed, true)) {
            throw ValidationException::withMessages(['status' =>
                "Job card cannot move from " . str_replace('_', ' ', $job->status) . " to " . str_replace('_', ' ', $to) . "."]);
        }
        if ($to === 'in_progress') {
            if ($job->estimate_status !== 'approved') {
                throw ValidationException::withMessages(['status' =>
                    'Work cannot start before the customer approves the estimate.']);
            }
            if ($job->needs_reapproval) {
                throw ValidationException::withMessages(['status' =>
                    'Additional work is waiting for customer re-approval — work is on hold.']);
            }
        }
        if (in_array($to, ['quality_check', 'ready', 'delivered'], true) && $job->needs_reapproval) {
            throw ValidationException::withMessages(['status' =>
                'Additional work is waiting for customer re-approval before this job can move ahead.']);
        }
        return DB::transaction(function () use ($job, $to, $actorId, $note) {
            $patch = ['status' => $to];
            if ($to === 'delivered') $patch['delivered_at'] = now();
            if ($to === 'cancelled') {
                $patch['cancelled_at'] = now();
                // Reserved parts go back to stock.
                foreach ($job->items()->where('kind', 'part')->where('stock_deducted', true)->get() as $item) {
                    $part = $item->spare_part_id ? SparePart::find($item->spare_part_id) : null;
                    if ($part) {
                        $this->moveStock($part, $item->qty, 'job_return', [
                            'reference' => $job->job_code, 'created_by' => $actorId,
                            'reason' => "Job card {$job->job_code} cancelled — part back to stock",
                        ]);
                        $item->update(['stock_deducted' => false]);
                    }
                }
            }
            $job->update($patch);
            $this->event($job, $to, $note, $actorId);
            $this->syncRentalBike($job);
            return $job->refresh();
        });
    }

    /** Rental bike stays in maintenance while any of its job cards is open. */
    public function syncRentalBike(ServiceJob $job): void {
        if (!$job->bike_id) return;
        $bike = Bike::find($job->bike_id);
        if (!$bike || $bike->status === 'inactive') return;
        $open = ServiceJob::where('bike_id', $bike->id)->whereIn('status', ServiceJob::OPEN)->exists();
        $bike->update(['status' => $open ? 'maintenance' : 'available']);
    }

    public static function nextJobCode(): string {
        return 'RFJOB' . str_pad((string) ((ServiceJob::max('id') ?? 0) + 1), 5, '0', STR_PAD_LEFT);
    }

    public static function nextSaleCode(): string {
        return 'RFPS' . str_pad((string) ((\App\Models\PartSale::max('id') ?? 0) + 1), 5, '0', STR_PAD_LEFT);
    }

    /** Dashboard widgets for a set of stores. */
    public static function stats(array $storeIds): array {
        $jobs = ServiceJob::whereIn('store_id', $storeIds);
        return [
            'today_jobs' => (clone $jobs)->whereDate('scheduled_at', today())
                ->whereNotIn('status', ['delivered', 'cancelled'])->count(),
            'open_jobs' => (clone $jobs)->whereIn('status', ServiceJob::OPEN)->count(),
            'ready_for_delivery' => (clone $jobs)->where('status', 'ready')->count(),
            'awaiting_approval' => (clone $jobs)->where(fn($q) => $q
                ->where(fn($w) => $w->where('status', 'inspection')->where('estimate_status', 'pending'))
                ->orWhere('needs_reapproval', true))->count(),
            'low_stock_parts' => SparePart::whereIn('store_id', $storeIds)->where('is_active', true)->lowStock()->count(),
            'service_revenue_month' => round((float) (clone $jobs)->where('status', 'delivered')
                ->whereBetween('delivered_at', [now()->startOfMonth(), now()->endOfMonth()])->sum('grand_total'), 2),
            'parts_sales_month' => round((float) \App\Models\PartSale::whereIn('store_id', $storeIds)
                ->whereBetween('created_at', [now()->startOfMonth(), now()->endOfMonth()])->sum('total'), 2),
            // Phase 11 online parts shop.
            'part_orders_placed' => \App\Models\PartOrder::whereIn('store_id', $storeIds)->where('status', 'placed')->count(),
            'part_orders_open' => \App\Models\PartOrder::whereIn('store_id', $storeIds)
                ->whereIn('status', ['placed','confirmed','packed','ready_for_pickup','out_for_delivery'])->count(),
            'parts_shop_month' => PartsShopService::income($storeIds, now()->startOfMonth(), now()->endOfMonth())['gmv'],
            'service_due' => (clone $jobs)->where('status', 'delivered')
                ->whereNotNull('next_service_date')->whereDate('next_service_date', '<=', today()->addDays(30))->count(),
        ];
    }
}
