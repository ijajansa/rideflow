<?php
namespace App\Http\Controllers;
use App\Models\Bike;
use App\Models\BikeCategory;
use App\Models\PlatformSetting;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class AdminController extends Controller {
    public function dashboard() {
        return Inertia::render('admin/dashboard', [
            'stats' => [
                'vendors'=>Vendor::count(), 'stores'=>Store::count(), 'active_stores'=>Store::where('is_active',true)->count(),
                'bikes'=>Bike::count(), 'only_bikes'=>Bike::where('vehicle_type','bike')->count(),
                'cars'=>Bike::where('vehicle_type','car')->count(),
                'available'=>Bike::where('status','available')->count(),
                'on_trip'=>Bike::where('status','on_trip')->count(), 'maintenance'=>Bike::where('status','maintenance')->count(),
                'categories'=>BikeCategory::count(), 'customers'=>User::where('role','customer')->count(),
            ],
            'ops'=>app(PanelController::class)->opsStats(Store::pluck('id')->all()),
            'workshop'=>\App\Services\WorkshopService::stats(Store::pluck('id')->all()),
            'recentBikes'=>Bike::with(['store:id,name,city','category:id,name,vehicle_type'])->latest()->limit(6)->get(),
            'categories'=>BikeCategory::orderBy('sort_order')->get(),
            'storesByCity'=>Store::selectRaw('city, count(*) as total')->groupBy('city')->orderBy('city')->get(),
        ]);
    }

    // ---- Vendors ----
    public function vendors(Request $r) {
        $vendors = Vendor::withCount(['stores','bikes'])->with('owner:id,name,email,vendor_id,role')
            ->when($r->filled('q'), fn($q)=>$q->where('name','like','%'.$r->q.'%')->orWhere('email','like','%'.$r->q.'%'))
            ->latest()->paginate(10)->withQueryString();
        $editing = $r->filled('edit') ? Vendor::with('owner:id,name,email,vendor_id,role')->find($r->edit) : null;
        return Inertia::render('admin/vendors', ['vendors'=>$vendors,'editing'=>$editing,'filters'=>$r->only('q')]);
    }
    public function storeVendor(Request $r) {
        $data = $r->validate(['name'=>'required|string|max:150','email'=>'nullable|email|max:150','phone'=>'nullable|string|max:30',
            'status'=>'required|in:active,inactive','notes'=>'nullable|string|max:1000',
            'owner_name'=>'required|string|max:120','owner_email'=>'required|email|unique:users,email','owner_password'=>'nullable|string|min:8']);
        $vendor = Vendor::create([...collect($data)->only(['name','email','phone','status','notes'])->all(),
            'slug'=>Str::slug($data['name']).'-'.Str::lower(Str::random(5))]);
        $temp = ( $data['owner_password'] ?? null) ?: Str::password(10, symbols:false);
        User::create(['name'=>$data['owner_name'],'email'=>$data['owner_email'],'phone'=>$data['phone']??null,
            'role'=>'vendor','vendor_id'=>$vendor->id,'status'=>'active','password'=>Hash::make($temp)]);
        return back()->with('success',"Vendor created. Owner login {$data['owner_email']} · temporary password: {$temp}");
    }
    public function updateVendor(Request $r, Vendor $vendor) {
        $data = $r->validate(['name'=>'required|string|max:150','email'=>'nullable|email|max:150','phone'=>'nullable|string|max:30',
            'status'=>'required|in:active,inactive','notes'=>'nullable|string|max:1000','commission_percent'=>'nullable|numeric|min:0|max:100']);
        $vendor->update($data);
        return redirect('/admin/vendors')->with('success','Vendor updated.');
    }
    public function destroyVendor(Vendor $vendor) { $vendor->delete(); return back()->with('success','Vendor deleted (its stores and bikes too).'); }

    // ---- Stores ----
    public function stores(Request $r) {
        $stores = Store::with('vendor:id,name')->withCount('bikes')
            ->when($r->filled('q'), fn($q)=>$q->where(fn($w)=>$w->where('name','like','%'.$r->q.'%')->orWhere('city','like','%'.$r->q.'%')))
            ->when($r->filled('vendor_id'), fn($q)=>$q->where('vendor_id',$r->vendor_id))
            ->latest()->paginate(10)->withQueryString();
        return Inertia::render('admin/stores', ['stores'=>$stores,'vendors'=>Vendor::orderBy('name')->get(['id','name']),
            'editing'=>$r->filled('edit') ? Store::find($r->edit) : null,'filters'=>$r->only(['q','vendor_id'])]);
    }
    private function storeRules(): array {
        return ['vendor_id'=>'required|exists:vendors,id','name'=>'required|string|max:150','city'=>'required|string|max:80',
            'address'=>'nullable|string|max:500','phone'=>'nullable|string|max:30','email'=>'nullable|email|max:150',
            'delivery_charge'=>'required|numeric|min:0|max:100000','is_active'=>'boolean',
            'latitude'=>'nullable|numeric|min:-90|max:90','longitude'=>'nullable|numeric|min:-180|max:180',
            'geofence_radius_km'=>'nullable|integer|min:1|max:500'];
    }
    public function storeStore(Request $r) { Store::create($r->validate($this->storeRules())); return back()->with('success','Store created.'); }
    public function updateStore(Request $r, Store $store) { $store->update($r->validate($this->storeRules())); return redirect('/admin/stores')->with('success','Store updated.'); }
    public function destroyStore(Store $store) { $store->delete(); return back()->with('success','Store deleted.'); }

    // ---- Categories + pricing (superadmin only; routes enforce role) ----
    public function categories(Request $r) {
        $vehicle = in_array($r->query('vehicle'), ['bike','car'], true) ? $r->query('vehicle') : 'all';
        return Inertia::render('admin/categories', [
            'vehicle'=>$vehicle,
            'categories'=>BikeCategory::withCount('bikes')
                ->when($vehicle !== 'all', fn($q)=>$q->where('vehicle_type',$vehicle))
                ->orderBy('vehicle_type')->orderBy('sort_order')->paginate(15)->withQueryString(),
            'editing'=>$r->filled('edit') ? BikeCategory::find($r->edit) : null,
        ]);
    }
    private function categoryRules(?BikeCategory $c = null): array {
        return ['name'=>'required|string|max:100','description'=>'nullable|string|max:500',
            'vehicle_type'=>'nullable|in:bike,car',
            'hourly_price'=>'required|numeric|min:0|max:1000000','daily_price'=>'required|numeric|min:0|max:1000000',
            'weekly_price'=>'required|numeric|min:0|max:1000000','deposit_amount'=>'required|numeric|min:0|max:1000000',
            'km_per_day'=>'nullable|integer|min:0|max:100000','extra_km_charge'=>'nullable|numeric|min:0|max:100000',
            'driver_available'=>'nullable|boolean','driver_charge_per_day'=>'nullable|numeric|min:0|max:1000000',
            'is_active'=>'boolean','sort_order'=>'nullable|integer|min:0|max:999'];
    }
    public function storeCategory(Request $r) {
        $data = $r->validate($this->categoryRules());
        $data['vehicle_type'] = $data['vehicle_type'] ?? 'bike';
        if (($data['km_per_day'] ?? null) === '') $data['km_per_day'] = null;
        BikeCategory::create([...$data,'slug'=>Str::slug($data['name']).'-'.Str::lower(Str::random(4))]);
        return back()->with('success','Category created with pricing.');
    }
    public function updateCategory(Request $r, BikeCategory $category) {
        $data = $r->validate($this->categoryRules($category));
        $data['vehicle_type'] = $data['vehicle_type'] ?? $category->vehicle_type ?? 'bike';
        if (($data['km_per_day'] ?? null) === '') $data['km_per_day'] = null;
        $category->update($data);
        return redirect('/admin/categories')->with('success','Category pricing updated.');
    }
    public function destroyCategory(BikeCategory $category) {
        if ($category->bikes()->exists()) return back()->with('error','Category has vehicles — deactivate it instead of deleting.');
        $category->delete(); return back()->with('success','Category deleted.');
    }

    // ---- All bikes (legacy list; CRUD parity routes use PanelController) ----
    public function bikes(Request $r) {
        $bikes = Bike::with(['store:id,name,city,vendor_id','store.vendor:id,name','category:id,name,vehicle_type'])
            ->when(in_array($r->query('vehicle_type'), ['bike','car'], true), fn($q)=>$q->where('vehicle_type',$r->vehicle_type))
            ->when($r->filled('status'), fn($q)=>$q->where('status',$r->status))
            ->when($r->filled('q'), fn($q)=>$q->where(fn($w)=>$w->where('name','like','%'.$r->q.'%')->orWhere('registration_number','like','%'.$r->q.'%')))
            ->latest()->paginate(12)->withQueryString();
        return Inertia::render('admin/bikes', ['bikes'=>$bikes,'filters'=>$r->only(['q','status','vehicle_type'])]);
    }

    // ---- Platform settings ----
    public function settings() {
        return Inertia::render('admin/settings', [
            'settings'=>PlatformSetting::publicSettings(),
            'gps'=>[
                'has_api_key'=>PlatformSetting::hasSecret('gps_api_key_encrypted'),
                'has_webhook_secret'=>PlatformSetting::hasSecret('gps_webhook_secret_encrypted'),
                'webhook_url'=>url('/webhooks/gps'),
            ],
        ]);
    }
    public function updateSettings(Request $r) {
        $data = $r->validate(['site_name'=>'required|string|max:120','support_email'=>'required|email','support_phone'=>'nullable|string|max:30',
            'max_booking_days'=>'required|integer|min:1|max:90','currency'=>'required|string|size:3','cancel_free_hours'=>'required|integer|min:0|max:720','cancel_charge_percent'=>'required|numeric|min:0|max:100','booking_buffer_minutes'=>'required|integer|min:0|max:1440','extra_hour_grace_minutes'=>'required|integer|min:0|max:1440','early_return_refund_percent'=>'required|numeric|min:0|max:100','commission_percent'=>'required|numeric|min:0|max:100',
            'gps_provider_name'=>'nullable|string|max:80','gps_api_base_url'=>'nullable|url|max:255',
            'gps_simulator_mode'=>'nullable|in:0,1','gps_overspeed_kmh'=>'nullable|numeric|min:10|max:300',
            'gps_offline_minutes'=>'nullable|integer|min:5|max:10080','gps_customer_location_visible'=>'nullable|in:0,1',
            'gps_api_key'=>'nullable|string|max:500','gps_webhook_secret'=>'nullable|string|max:500',
            'gps_clear_api_key'=>'nullable|boolean','gps_clear_webhook_secret'=>'nullable|boolean']);
        $apiKey = $data['gps_api_key'] ?? null; $webhookSecret = $data['gps_webhook_secret'] ?? null;
        $clearKey = !empty($data['gps_clear_api_key']); $clearSecret = !empty($data['gps_clear_webhook_secret']);
        unset($data['gps_api_key'], $data['gps_webhook_secret'], $data['gps_clear_api_key'], $data['gps_clear_webhook_secret']);
        PlatformSetting::putMany(array_filter($data, fn($v)=>$v!==null));
        // Secrets are stored encrypted; blank field keeps the saved value.
        if ($clearKey) PlatformSetting::putSecret('gps_api_key_encrypted', null);
        elseif ($apiKey) PlatformSetting::putSecret('gps_api_key_encrypted', $apiKey);
        if ($clearSecret) PlatformSetting::putSecret('gps_webhook_secret_encrypted', null);
        elseif ($webhookSecret) PlatformSetting::putSecret('gps_webhook_secret_encrypted', $webhookSecret);
        return back()->with('success','Platform settings saved.');
    }
}
