<?php
namespace App\Http\Controllers;

use App\Models\PartSale;
use App\Models\PartStockMovement;
use App\Models\SparePart;
use App\Models\Store;
use App\Services\WorkshopService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Phase 7 spare parts: catalogue per store, stock-in purchases, adjustments,
 * stock ledger, low-stock list and counter sales with GST invoice.
 * Superadmin parity via manageableStoreIds() (all stores).
 */
class SparePartsController extends Controller {
    public function __construct(private WorkshopService $workshop) {}
    private function prefix(Request $r): string { return $r->user()->role === 'superadmin' ? '/admin' : '/panel'; }
    private function storeIds(Request $r): array { return $r->user()->manageableStoreIds(); }
    private function scopedPart(Request $r, SparePart $part): SparePart {
        abort_unless(in_array($part->store_id, $this->storeIds($r), true), 404);
        return $part;
    }
    private function stores(Request $r) {
        return Store::whereIn('id', $this->storeIds($r))->orderBy('name')->get(['id', 'name', 'city']);
    }

    public function index(Request $r) {
        $ids = $this->storeIds($r);
        $parts = SparePart::whereIn('store_id', $ids)->with('store:id,name,city')
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('category'), fn($q) => $q->where('category', $r->category))
            ->when($r->boolean('low_stock'), fn($q) => $q->lowStock())
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('name', 'like', '%' . $r->q . '%')->orWhere('sku', 'like', '%' . $r->q . '%')
                ->orWhere('brand', 'like', '%' . $r->q . '%')
                ->orWhere('compatible_vehicles', 'like', '%' . $r->q . '%')))
            ->latest()->paginate(10)->withQueryString();
        $editing = null; $ledgerPart = null; $movements = null;
        if ($r->filled('edit')) {
            $editing = SparePart::whereIn('store_id', $ids)->find($r->edit);
            abort_unless($editing, 404);
        }
        if ($r->filled('ledger')) {
            $ledgerPart = SparePart::whereIn('store_id', $ids)->with('store:id,name,city')->find($r->ledger);
            abort_unless($ledgerPart, 404);
            $movements = PartStockMovement::where('spare_part_id', $ledgerPart->id)
                ->with('creator:id,name')->latest()->paginate(15)->withQueryString();
        }
        return Inertia::render('panel/parts/index', [
            'parts' => $parts, 'editing' => $editing, 'ledgerPart' => $ledgerPart, 'movements' => $movements,
            'filters' => $r->only(['q', 'store_id', 'category', 'low_stock']),
            'stores' => $this->stores($r), 'categories' => SparePart::CATEGORIES,
            'stats' => WorkshopService::stats($ids),
            'stockValue' => round((float) SparePart::whereIn('store_id', $ids)
                ->selectRaw('SUM(stock_qty * purchase_price) as v')->value('v'), 2),
        ]);
    }

    private function partRules(Request $r, ?SparePart $part = null): array {
        return [
            'store_id' => ['required', Rule::in($this->storeIds($r))],
            'name' => 'required|string|max:150',
            'sku' => ['required', 'string', 'max:60',
                Rule::unique('spare_parts', 'sku')->where('store_id', $r->input('store_id'))->ignore($part?->id)],
            'brand' => 'nullable|string|max:80',
            'category' => 'nullable|in:' . implode(',', SparePart::CATEGORIES),
            'compatible_vehicles' => 'nullable|string|max:300',
            'purchase_price' => 'required|numeric|min:0|max:1000000',
            'selling_price' => 'required|numeric|min:0|max:1000000',
            'gst_percent' => 'required|numeric|min:0|max:100',
            'opening_stock' => 'nullable|integer|min:0|max:1000000',
            'low_stock_threshold' => 'required|integer|min:0|max:100000',
            'unit' => 'required|string|max:20', 'is_active' => 'boolean',
            'description' => 'nullable|string|max:600',
            'image' => 'nullable|image|max:5120',
        ];
    }

    public function store(Request $r) {
        $data = $r->validate($this->partRules($r));
        $opening = (int) ($data['opening_stock'] ?? 0);
        unset($data['opening_stock'], $data['image']);
        if ($r->hasFile('image')) $data['image_path'] = $r->file('image')->store('parts', 'public');
        $data['sku'] = strtoupper(trim($data['sku']));
        $part = DB::transaction(function () use ($data, $opening, $r) {
            $part = SparePart::create([...$data, 'stock_qty' => 0]);
            if ($opening > 0) {
                $this->workshop->moveStock($part, $opening, 'purchase', [
                    'unit_cost' => $data['purchase_price'], 'created_by' => $r->user()->id,
                    'reason' => 'Opening stock when the part was added.',
                ]);
            }
            return $part;
        });
        return redirect($this->prefix($r) . '/spare-parts')
            ->with('success', "Part {$part->sku} added with {$opening} {$part->unit} opening stock.");
    }

    public function update(Request $r, SparePart $part) {
        $part = $this->scopedPart($r, $part);
        $data = $r->validate($this->partRules($r, $part));
        unset($data['opening_stock'], $data['image']);
        $data['sku'] = strtoupper(trim($data['sku']));
        if ($r->hasFile('image')) {
            if ($part->image_path && !str_starts_with($part->image_path, '/')) {
                \Illuminate\Support\Facades\Storage::disk('public')->delete($part->image_path);
            }
            $data['image_path'] = $r->file('image')->store('parts', 'public');
        }
        $part->update($data); // stock_qty only changes via stock-in / adjustment / sale / job use
        return redirect($this->prefix($r) . '/spare-parts')->with('success', 'Part updated.');
    }

    public function destroy(Request $r, SparePart $part) {
        $this->scopedPart($r, $part)->delete();
        return back()->with('success', 'Part deleted.');
    }

    /** Stock-in purchase entry: supplier + invoice + qty + cost. */
    public function stockIn(Request $r, SparePart $part) {
        $part = $this->scopedPart($r, $part);
        $data = $r->validate([
            'qty' => 'required|integer|min:1|max:1000000', 'unit_cost' => 'required|numeric|min:0|max:1000000',
            'supplier' => 'nullable|string|max:150', 'invoice_no' => 'nullable|string|max:80',
        ]);
        DB::transaction(function () use ($part, $data, $r) {
            $this->workshop->moveStock($part, $data['qty'], 'purchase', [
                'unit_cost' => $data['unit_cost'], 'supplier' => $data['supplier'] ?? null,
                'invoice_no' => $data['invoice_no'] ?? null, 'created_by' => $r->user()->id,
                'reason' => 'Stock-in purchase' . (!empty($data['supplier']) ? ' from ' . $data['supplier'] : '') . '.',
            ]);
            $part->update(['purchase_price' => $data['unit_cost']]);
        });
        return back()->with('success', "Stock-in saved — {$part->name} now {$part->fresh()->stock_qty} {$part->unit}.");
    }

    /** Manual correction (+/-) with a mandatory reason; never below zero. */
    public function adjust(Request $r, SparePart $part) {
        $part = $this->scopedPart($r, $part);
        $data = $r->validate([
            'qty_change' => 'required|integer|not_in:0|min:-1000000|max:1000000',
            'reason' => 'required|string|max:300',
        ]);
        $this->workshop->moveStock($part, $data['qty_change'], 'adjustment', [
            'reason' => $data['reason'], 'created_by' => $r->user()->id,
        ]);
        return back()->with('success', "Stock adjusted — {$part->name} now {$part->fresh()->stock_qty} {$part->unit}.");
    }

    // ---------- Counter sales ----------
    public function sales(Request $r) {
        $ids = $this->storeIds($r);
        $sales = PartSale::whereIn('store_id', $ids)->with(['store:id,name,city', 'items'])
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('sale_code', 'like', '%' . $r->q . '%')
                ->orWhere('customer_name', 'like', '%' . $r->q . '%')
                ->orWhere('customer_phone', 'like', '%' . $r->q . '%')))
            ->latest()->paginate(10)->withQueryString();
        return Inertia::render('panel/parts/sales', [
            'sales' => $sales, 'filters' => $r->only(['q', 'store_id']), 'stores' => $this->stores($r),
            'parts' => SparePart::whereIn('store_id', $ids)->where('is_active', true)->where('stock_qty', '>', 0)
                ->orderBy('name')->get(['id', 'store_id', 'name', 'sku', 'selling_price', 'gst_percent', 'stock_qty', 'unit']),
            'stats' => WorkshopService::stats($ids),
        ]);
    }

    public function storeSale(Request $r) {
        $data = $r->validate([
            'store_id' => ['required', Rule::in($this->storeIds($r))],
            'customer_name' => 'required|string|max:120', 'customer_phone' => 'nullable|string|max:30',
            'payment_method' => 'required|in:cash,upi,card,pending',
            'items' => 'required|array|min:1|max:50',
            'items.*.spare_part_id' => 'required|exists:spare_parts,id',
            'items.*.qty' => 'required|integer|min:1|max:9999',
            'items.*.unit_price' => 'nullable|numeric|min:0|max:1000000',
        ]);
        $sale = DB::transaction(function () use ($data, $r) {
            // Merge duplicate part lines so the stock guard sees the true total.
            $merged = [];
            foreach ($data['items'] as $line) {
                $key = $line['spare_part_id'];
                $merged[$key] = ['spare_part_id' => $key, 'qty' => ($merged[$key]['qty'] ?? 0) + $line['qty'],
                    'unit_price' => $line['unit_price'] ?? ($merged[$key]['unit_price'] ?? null)];
            }
            $sale = PartSale::create([
                'store_id' => $data['store_id'], 'sale_code' => WorkshopService::nextSaleCode(),
                'customer_name' => $data['customer_name'], 'customer_phone' => $data['customer_phone'] ?? null,
                'payment_method' => $data['payment_method'],
                'payment_status' => $data['payment_method'] === 'pending' ? 'pending' : 'paid',
                'sold_by' => $r->user()->id,
            ]);
            $subtotal = 0; $gst = 0;
            foreach ($merged as $line) {
                $part = SparePart::where('store_id', $data['store_id'])->find($line['spare_part_id']);
                if (!$part) {
                    throw \Illuminate\Validation\ValidationException::withMessages(
                        ['items' => 'One of the selected parts belongs to another store.']);
                }
                $price = $line['unit_price'] ?? (float) $part->selling_price;
                $math = WorkshopService::lineMath($line['qty'], (float) $price, (float) $part->gst_percent);
                $this->workshop->moveStock($part, -$line['qty'], 'sale', [
                    'reference' => $sale->sale_code, 'created_by' => $r->user()->id,
                    'reason' => "Counter sale {$sale->sale_code} to {$data['customer_name']}",
                ]);
                $sale->items()->create([
                    'spare_part_id' => $part->id, 'name_snapshot' => $part->name, 'sku_snapshot' => $part->sku,
                    'qty' => $line['qty'], 'unit_price' => $price, 'gst_percent' => (float) $part->gst_percent, ...$math,
                ]);
                $subtotal += $math['line_subtotal']; $gst += $math['line_gst'];
            }
            $sale->update(['subtotal' => round($subtotal, 2), 'gst_total' => round($gst, 2),
                'total' => round($subtotal + $gst, 2)]);
            return $sale;
        });
        return redirect($this->prefix($r) . '/part-sales/' . $sale->id . '/invoice')
            ->with('success', "Counter sale {$sale->sale_code} saved — stock deducted.");
    }

    public function saleInvoice(Request $r, PartSale $sale) {
        abort_unless(in_array($sale->store_id, $this->storeIds($r), true), 404);
        $sale->load(['store:id,name,city,address,phone', 'items', 'seller:id,name']);
        return Inertia::render('servicing/invoice', ['kind' => 'sale', 'sale' => $sale, 'job' => null, 'layout' => 'panel']);
    }
}
