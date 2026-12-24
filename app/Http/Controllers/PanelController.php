<?php
namespace App\Http\Controllers;
use App\Models\Bike;
use App\Models\BikeCategory;
use App\Models\Store;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Vendor/store-manager panel; superadmin also uses it for full vendor parity (all stores). */
class PanelController extends Controller {
    private function prefix(Request $r): string { return $r->user()->role==='superadmin' ? '/admin' : '/panel'; }
    private function storeIds(Request $r): array { return $r->user()->manageableStoreIds(); }
    private function scopedBike(Request $r, Bike $bike): Bike {
        abort_unless(in_array($bike->store_id, $this->storeIds($r), true), 404);
        return $bike;
    }

    public function dashboard(Request $r) {
        $ids = $this->storeIds($r);
        $bikes = Bike::whereIn('store_id', $ids);
        return Inertia::render('panel/dashboard', [
            'stats'=>['stores'=>count($ids),'bikes'=>(clone $bikes)->count(),
                'available'=>(clone $bikes)->where('status','available')->count(),
                'on_trip'=>(clone $bikes)->where('status','on_trip')->count(),
                'maintenance'=>(clone $bikes)->where('status','maintenance')->count(),
                'inactive'=>(clone $bikes)->where('status','inactive')->count()],
            'stores'=>Store::whereIn('id',$ids)->withCount('bikes')->orderBy('name')->get(),
            'recentBikes'=>Bike::whereIn('store_id',$ids)->with(['store:id,name,city','category:id,name'])->latest()->limit(6)->get(),
            'ops'=>$this->opsStats($ids),
            'expiring'=>Bike::whereIn('store_id',$ids)->where(fn($q)=>$q->whereBetween('insurance_expiry',[now(),now()->addDays(30)])
                ->orWhereBetween('puc_expiry',[now(),now()->addDays(30)]))->with('store:id,name')->limit(6)->get(),
        ]);
    }

    /** Today's store operations: pickups/returns/deliveries/verifications. */
    public function opsStats(array $ids): array {
        $b = \App\Models\Booking::whereIn('store_id',$ids);
        return [
            'today_pickups'=>(clone $b)->whereIn('status',['confirmed'])->whereDate('starts_at',today())->count(),
            'today_returns'=>(clone $b)->where('status','on_trip')->whereDate('ends_at',today())->count(),
            'today_deliveries'=>\App\Models\DeliveryTask::whereIn('store_id',$ids)->where('kind','delivery')->whereDate('scheduled_at',today())->where('status','!=','cancelled')->count(),
            'today_return_pickups'=>\App\Models\DeliveryTask::whereIn('store_id',$ids)->where('kind','return_pickup')->whereDate('scheduled_at',today())->where('status','!=','cancelled')->count(),
            'pending_verifications'=>(clone $b)->where('status','pending')->count(),
            'walk_ins_today'=>(clone $b)->where('source','walk_in')->whereDate('starts_at',today())->count(),
            'overdue'=>(clone $b)->where('status','on_trip')->where('ends_at','<',now())->count(),
        ];
    }
    public function stores(Request $r) {
        $stores = Store::whereIn('id', $this->storeIds($r))->withCount('bikes')
            ->when($r->filled('q'), fn($q)=>$q->where(fn($w)=>$w->where('name','like','%'.$r->q.'%')->orWhere('city','like','%'.$r->q.'%')))
            ->orderBy('name')->paginate(10)->withQueryString();
        $editing = null;
        if ($r->filled('edit')) { $editing = Store::whereIn('id',$this->storeIds($r))->find($r->edit); abort_unless($editing, 404); }
        return Inertia::render('panel/stores', ['stores'=>$stores,'editing'=>$editing,'filters'=>$r->only('q'),
            'canEdit'=>in_array($r->user()->role,['vendor','superadmin'],true)]);
    }
    public function updateStore(Request $r, Store $store) {
        abort_unless($r->user()->role==='superadmin' || ($r->user()->role==='vendor' && $store->vendor_id === $r->user()->vendor_id), 404);
        // Vendor assignment is superadmin-only: vendor_id is never accepted here.
        $data = $r->validate(['name'=>'required|string|max:150','city'=>'required|string|max:80','address'=>'nullable|string|max:500',
            'phone'=>'nullable|string|max:30','email'=>'nullable|email|max:150','delivery_charge'=>'required|numeric|min:0|max:100000','is_active'=>'boolean',
            'latitude'=>'nullable|numeric|min:-90|max:90','longitude'=>'nullable|numeric|min:-180|max:180',
            'geofence_radius_km'=>'nullable|integer|min:1|max:500']);
        $store->update($data);
        return redirect($this->prefix($r).'/stores')->with('success','Store updated.');
    }

    public function categories() { // read-only pricing view for vendors/managers
        return Inertia::render('panel/categories', ['categories'=>BikeCategory::where('is_active',true)->orderBy('sort_order')->paginate(10)]);
    }

    public function bikes(Request $r) {
        $bikes = Bike::whereIn('store_id', $this->storeIds($r))->with(['store:id,name,city','category:id,name'])
            ->when($r->filled('store_id'), fn($q)=>$q->where('store_id',$r->store_id))
            ->when($r->filled('category_id'), fn($q)=>$q->where('category_id',$r->category_id))
            ->when($r->filled('status'), fn($q)=>$q->where('status',$r->status))
            ->when($r->filled('q'), fn($q)=>$q->where(fn($w)=>$w->where('name','like','%'.$r->q.'%')->orWhere('model','like','%'.$r->q.'%')->orWhere('registration_number','like','%'.$r->q.'%')))
            ->latest()->paginate(10)->withQueryString();
        return Inertia::render('panel/bikes/index', ['bikes'=>$bikes,'filters'=>$r->only(['q','store_id','category_id','status']),
            'stores'=>Store::whereIn('id',$this->storeIds($r))->orderBy('name')->get(['id','name','city']),
            'categories'=>BikeCategory::where('is_active',true)->orderBy('sort_order')->get(['id','name'])]);
    }
    private function bikeFormProps(Request $r, ?Bike $bike = null): array {
        return ['bike'=>$bike?->load(['store:id,name,city','category']),
            'stores'=>Store::whereIn('id',$this->storeIds($r))->orderBy('name')->get(['id','name','city']),
            'categories'=>BikeCategory::where('is_active',true)->orderBy('sort_order')->get()];
    }
    public function createBike(Request $r) { return Inertia::render('panel/bikes/form', $this->bikeFormProps($r)); }
    public function editBike(Request $r, Bike $bike) { return Inertia::render('panel/bikes/form', $this->bikeFormProps($r, $this->scopedBike($r,$bike))); }
    public function showBike(Request $r, Bike $bike) {
        $bike = $this->scopedBike($r,$bike)->load(['store.vendor:id,name','category']);
        return Inertia::render('panel/bikes/show', ['bike'=>$bike,
            'bookings'=>\App\Models\Booking::where('bike_id',$bike->id)->whereIn('status',\App\Models\Booking::BLOCKING)
                ->where('ends_at','>',now())->with('customer:id,name,phone')->newestFirst()->limit(30)->get()]);
    }
    private function bikeRules(Request $r, ?Bike $bike = null): array {
        return ['store_id'=>['required', Rule::in($this->storeIds($r))],
            'category_id'=>'required|exists:bike_categories,id','name'=>'required|string|max:150','model'=>'nullable|string|max:150',
            'registration_number'=>['required','string','max:30', Rule::unique('bikes','registration_number')->ignore($bike?->id)],
            'year'=>'nullable|integer|min:1990|max:'.(now()->year+1),'fuel'=>'required|in:petrol,electric',
            'transmission'=>'required|in:manual,automatic','cc'=>'nullable|integer|min:0|max:3000',
            'odometer'=>'required|integer|min:0','insurance_expiry'=>'nullable|date','puc_expiry'=>'nullable|date','rc_expiry'=>'nullable|date',
            'status'=>'required|in:available,on_trip,maintenance,inactive','gps_device_id'=>['nullable','string','max:80', Rule::unique('bikes','gps_device_id')->ignore($bike?->id)],
            'description'=>'nullable|string|max:1000','image'=>'nullable|image|max:4096'];
    }
    public function storeBike(Request $r) {
        $data = $r->validate($this->bikeRules($r));
        if ($r->hasFile('image')) $data['image_path'] = $r->file('image')->store('bikes','public');
        unset($data['image']);
        $data['registration_number'] = strtoupper(trim($data['registration_number']));
        Bike::create($data);
        return redirect($this->prefix($r).'/bikes')->with('success','Bike added to the fleet.');
    }
    public function updateBike(Request $r, Bike $bike) {
        $bike = $this->scopedBike($r,$bike);
        $data = $r->validate($this->bikeRules($r,$bike));
        if ($r->hasFile('image')) $data['image_path'] = $r->file('image')->store('bikes','public');
        unset($data['image']);
        $data['registration_number'] = strtoupper(trim($data['registration_number']));
        $bike->update($data);
        return redirect($this->prefix($r).'/bikes')->with('success','Bike updated.');
    }
    public function destroyBike(Request $r, Bike $bike) {
        $this->scopedBike($r,$bike)->delete();
        return redirect($this->prefix($r).'/bikes')->with('success','Bike removed.');
    }
}
