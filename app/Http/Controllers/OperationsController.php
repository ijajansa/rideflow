<?php
namespace App\Http\Controllers;
use App\Models\Booking;
use App\Models\DeliveryTask;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorPayout;
use App\Services\EarningsService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Phase 4: delivery operations + earnings/payouts. Superadmin = all vendors/stores. */
class OperationsController extends Controller {
    private function prefix(Request $r): string { return $r->user()->role === 'superadmin' ? '/admin' : '/panel'; }
    private function storeIds(Request $r): array { return $r->user()->manageableStoreIds(); }

    // ---------- Delivery queue ----------
    public function deliveries(Request $r) {
        // Lazily create tasks for delivery bookings that predate phase 4.
        Booking::where('delivery_type','delivery')->whereIn('status',['pending','confirmed','on_trip'])
            ->whereIn('store_id', $this->storeIds($r))->each(fn($b)=>DeliveryTask::syncForBooking($b));
        $date = $r->query('date', today()->toDateString());
        $base = DeliveryTask::whereIn('store_id', $this->storeIds($r))
            ->when($r->user()->role === 'delivery_staff', fn($q)=>$q->where(fn($w)=>$w->where('assigned_to',$r->user()->id)->orWhereNull('assigned_to')));
        $tasks = (clone $base)->with(['booking.customer:id,name,phone','booking.bike:id,name,registration_number,vehicle_type','store:id,name,city','assignee:id,name'])
            ->when($r->query('scope','today') === 'today', fn($q)=>$q->whereDate('scheduled_at',$date))
            ->when($r->filled('status'), fn($q)=>$q->where('status',$r->status))
            ->when($r->filled('kind'), fn($q)=>$q->where('kind',$r->kind))
            ->when($r->filled('store_id'), fn($q)=>$q->where('store_id',$r->store_id))
            ->orderByDesc('scheduled_at')->orderByDesc('id')->paginate(15)->withQueryString(); // newest task first
        return Inertia::render('panel/deliveries/index', [
            'tasks'=>$tasks, 'filters'=>$r->only(['status','kind','store_id','scope','date']), 'date'=>$date,
            'stores'=>Store::whereIn('id',$this->storeIds($r))->orderBy('name')->get(['id','name','city']),
            'staff'=>User::whereIn('role',['delivery_staff','store_manager','vendor'])
                ->where(fn($q)=>$q->whereIn('store_id',$this->storeIds($r))
                    ->orWhereIn('vendor_id', Store::whereIn('id',$this->storeIds($r))->pluck('vendor_id')))
                ->orderBy('name')->get(['id','name','role','store_id']),
            'stats'=>[
                'today_deliveries'=>(clone $base)->where('kind','delivery')->whereDate('scheduled_at',today())->count(),
                'today_pickups'=>(clone $base)->where('kind','return_pickup')->whereDate('scheduled_at',today())->count(),
                'out_now'=>(clone $base)->where('status','out_for_delivery')->count(),
                'unassigned'=>(clone $base)->where('status','scheduled')->whereNull('assigned_to')->whereDate('scheduled_at','>=',today())->count(),
                'charge_pending'=>round((float)(clone $base)->where('charge_collected',false)->where('status','!=','cancelled')->sum('charge'),2),
            ],
            'isAdmin'=>$r->user()->role==='superadmin', 'isStaff'=>$r->user()->role==='delivery_staff',
        ]);
    }

    public function updateDelivery(Request $r, DeliveryTask $task) {
        abort_unless(in_array($task->store_id, $this->storeIds($r), true), 404);
        if ($r->user()->role === 'delivery_staff') {
            abort_unless($task->assigned_to === null || $task->assigned_to === $r->user()->id, 404);
        }
        $data = $r->validate([
            'status'=>'nullable|in:scheduled,out_for_delivery,delivered,collected,cancelled',
            'assigned_to'=>'nullable|exists:users,id', 'assigned_name'=>'nullable|string|max:120',
            'charge_collected'=>'nullable|boolean', 'notes'=>'nullable|string|max:500',
        ]);
        if (!empty($data['assigned_to'])) {
            $assignee = User::find($data['assigned_to']);
            abort_unless($assignee && in_array($assignee->role,['delivery_staff','store_manager','vendor'],true), 422);
            $data['assigned_name'] = $assignee->name;
        }
        if (($data['status'] ?? null) && in_array($data['status'],['delivered','collected'],true)) {
            // Kind must match its completion status.
            abort_unless(($task->kind === 'delivery') === ($data['status'] === 'delivered'), 422,
                $task->kind === 'delivery' ? 'A delivery task completes as delivered.' : 'A return pickup completes as collected.');
            $data['completed_at'] = now();
        }
        $task->update(array_filter($data, fn($v)=>$v !== null));
        return back()->with('success', 'Delivery task updated: '.$task->fresh()->status_label.'.');
    }

    // ---------- Earnings ----------
    public function earnings(Request $r, EarningsService $svc) {
        $user = $r->user();
        abort_unless(in_array($user->role,['superadmin','vendor'],true), 403);
        $period = $r->query('period','month');
        $range = $svc->periodRange($period, $r->query('from'), $r->query('to'));
        if ($user->role === 'vendor') {
            $vendor = Vendor::findOrFail($user->vendor_id);
            return Inertia::render('panel/earnings/index', [
                'isAdmin'=>false,'period'=>$period,'filters'=>$r->only(['from','to']),
                'summary'=>$svc->summary($vendor->id,$range),
                'today'=>$svc->summary($vendor->id,$svc->periodRange('today')),
                'week'=>$svc->summary($vendor->id,$svc->periodRange('week')),
                'month'=>$svc->summary($vendor->id,$svc->periodRange('month')),
                'byStore'=>$svc->breakup($vendor->id,$range,'store'),
                'byBike'=>$svc->breakup($vendor->id,$range,'bike'),
                'byCategory'=>$svc->breakup($vendor->id,$range,'category'),
                'byVehicleType'=>$svc->breakup($vendor->id,$range,'vehicle_type'),
                'payout'=>$svc->pendingPayout($vendor),
                'payouts'=>$vendor->payouts()->paginate(10)->withQueryString(),
                'vendor'=>['id'=>$vendor->id,'name'=>$vendor->name,'commission_percent'=>$vendor->effectiveCommissionPercent()],
            ]);
        }
        // Superadmin platform earnings + per-vendor + payouts
        $vendors = Vendor::orderBy('name')->get()->map(function ($v) use ($svc,$range) {
            return ['id'=>$v->id,'name'=>$v->name,'status'=>$v->status,
                'commission_percent'=>$v->commission_percent !== null ? (float)$v->commission_percent : null,
                'effective_commission_percent'=>$v->effectiveCommissionPercent(),
                'summary'=>$svc->summary($v->id,$range), 'payout'=>$svc->pendingPayout($v)];
        });
        $platform = $svc->summary(null,$range);
        $platform['commission'] = round($vendors->sum(fn($v)=>$v['summary']['commission']),2);
        $platform['vendor_net'] = round($platform['gross'] - $platform['commission'],2);
        return Inertia::render('panel/earnings/index', [
            'isAdmin'=>true,'period'=>$period,'filters'=>$r->only(['from','to']),
            'summary'=>$platform,
            'today'=>$svc->summary(null,$svc->periodRange('today')),
            'week'=>$svc->summary(null,$svc->periodRange('week')),
            'month'=>$svc->summary(null,$svc->periodRange('month')),
            'vendors'=>$vendors,
            'payouts'=>VendorPayout::with('vendor:id,name')->latest('paid_at')->paginate(10)->withQueryString(),
            'byVehicleType'=>$svc->breakup(null,$range,'vehicle_type'),
            'globalCommission'=>(float)(\App\Models\PlatformSetting::allSettings()['commission_percent'] ?? 10),
        ]);
    }

    public function exportEarnings(Request $r, EarningsService $svc) {
        $user = $r->user();
        abort_unless(in_array($user->role,['superadmin','vendor'],true), 403);
        $range = $svc->periodRange($r->query('period','month'), $r->query('from'), $r->query('to'));
        $vendorId = $user->role === 'vendor' ? $user->vendor_id : ($r->filled('vendor_id') ? (int)$r->vendor_id : null);
        $rows = Booking::whereIn('status', EarningsService::EARNING_STATUSES)
            ->when($vendorId, fn($q)=>$q->where('vendor_id',$vendorId))
            ->when($range[0], fn($q)=>$q->whereBetween('starts_at',$range))
            ->with(['vendor:id,name','store:id,name','bike:id,name,registration_number','customer:id,name'])
            ->newestFirst()->get();
        $csv = "Booking,Vendor,Store,Vehicle,Vehicle type,Driver,Customer,Start,Status,Rent,Driver charge,Delivery,Extra hours,Extra km,Damage,Early refund,Gross\n";
        foreach ($rows as $b) {
            $gross = (float)$b->rent_amount+(float)$b->driver_charge+(float)$b->delivery_charge+(float)$b->extra_hours_amount+(float)$b->extra_km_amount+(float)$b->damage_amount-(float)$b->early_return_refund;
            $cells = [$b->booking_code,$b->vendor?->name,$b->store?->name,($b->bike?->name).' '.($b->bike?->registration_number),
                $b->vehicle_type ?? 'bike',$b->driver_option ?? 'self_drive',
                $b->customer?->name,$b->starts_at->format('Y-m-d H:i'),$b->status,$b->rent_amount,$b->driver_charge,$b->delivery_charge,
                $b->extra_hours_amount,$b->extra_km_amount,$b->damage_amount,$b->early_return_refund,number_format($gross,2,'.','')];
            $csv .= implode(',', array_map(fn($c)=>'"'.str_replace('"','""',(string)$c).'"',$cells))."\n";
        }
        return response($csv, 200, ['Content-Type'=>'text/csv',
            'Content-Disposition'=>'attachment; filename="rideflow-earnings.csv"']);
    }

    public function storePayout(Request $r, EarningsService $svc) {
        abort_unless($r->user()->role === 'superadmin', 403);
        $data = $r->validate(['vendor_id'=>'required|exists:vendors,id','amount'=>'required|numeric|min:0.01|max:100000000',
            'method'=>'required|in:bank,upi,cash,cheque','reference'=>'nullable|string|max:120',
            'notes'=>'nullable|string|max:500','paid_at'=>'required|date']);
        $vendor = Vendor::findOrFail($data['vendor_id']);
        $pending = $svc->pendingPayout($vendor)['pending_balance'];
        if ((float)$data['amount'] > max(0,$pending) + 0.009) {
            return back()->with('error', 'Payout exceeds pending balance ₹'.number_format(max(0,$pending),2).' for '.$vendor->name.'.');
        }
        $payout = VendorPayout::create([...$data,'created_by'=>$r->user()->id]);
        \App\Models\AuditLog::record('payout.recorded', 'Payout of ₹'.number_format((float)$data['amount'],2).' recorded for '.$vendor->name.' via '.$data['method'].' by '.$r->user()->name.'.', $r->user(), null, 'vendor', $vendor->id, ['vendor_id' => $vendor->id, 'amount' => (float)$data['amount'], 'method' => $data['method'], 'payout_id' => $payout->id]);
        return back()->with('success', 'Payout recorded for '.$vendor->name.': ₹'.number_format((float)$data['amount'],2).'.');
    }

    public function updateCommission(Request $r, Vendor $vendor) {
        abort_unless($r->user()->role === 'superadmin', 403);
        $data = $r->validate(['commission_percent'=>'nullable|numeric|min:0|max:100']);
        $vendor->update(['commission_percent'=>$data['commission_percent'] ?? null]);
        return back()->with('success', $data['commission_percent'] === null || $data['commission_percent'] === ''
            ? $vendor->name.' now uses the global commission.'
            : $vendor->name.' commission set to '.$data['commission_percent'].'%.');
    }
}
