<?php
namespace App\Http\Controllers;

use App\Models\Bike;
use App\Models\ServiceJob;
use App\Models\ServicePackage;
use App\Models\SparePart;
use App\Models\Store;
use App\Models\User;
use App\Services\WorkshopService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Phase 7 servicing: packages, job cards (backend + customer frontend),
 * estimate approval, rental-bike send-to-service, service bill invoice.
 * Superadmin parity via manageableStoreIds() (all stores).
 */
class ServicingController extends Controller {
    public function __construct(private WorkshopService $workshop) {}
    private function prefix(Request $r): string { return $r->user()->role === 'superadmin' ? '/admin' : '/panel'; }
    private function storeIds(Request $r): array { return $r->user()->manageableStoreIds(); }
    private function scopedJob(Request $r, ServiceJob $job): ServiceJob {
        abort_unless(in_array($job->store_id, $this->storeIds($r), true), 404);
        return $job;
    }
    private function stores(Request $r) {
        return Store::whereIn('id', $this->storeIds($r))->orderBy('name')->get(['id', 'name', 'city']);
    }
    private function mechanics(Request $r) {
        return User::whereIn('role', ['mechanic', 'store_manager', 'vendor'])
            ->where(fn($q) => $q->whereIn('store_id', $this->storeIds($r))
                ->orWhere(fn($w) => $w->where('role', 'vendor')
                    ->whereIn('vendor_id', Store::whereIn('id', $this->storeIds($r))->pluck('vendor_id'))))
            ->orderBy('name')->get(['id', 'name', 'role', 'store_id']);
    }

    // ---------- Backend: overview + packages ----------
    public function index(Request $r) {
        $ids = $this->storeIds($r);
        $packages = ServicePackage::where(fn($q) => $q->whereNull('store_id')->orWhereIn('store_id', $ids))
            ->with('store:id,name,city')->orderBy('sort_order')->orderByDesc('id')->paginate(10)->withQueryString();
        $editing = null;
        if ($r->filled('edit')) {
            $editing = ServicePackage::find($r->edit);
            abort_unless($editing && $this->canManagePackage($r, $editing), 404);
        }
        return Inertia::render('panel/servicing/index', [
            'stats' => WorkshopService::stats($ids),
            'packages' => $packages, 'editing' => $editing, 'stores' => $this->stores($r),
            'isSuperadmin' => $r->user()->role === 'superadmin',
            'todayJobs' => ServiceJob::whereIn('store_id', $ids)->whereDate('scheduled_at', today())
                ->whereNotIn('status', ['delivered', 'cancelled'])->with('store:id,name,city')
                ->orderBy('scheduled_at')->limit(8)->get(),
            'readyJobs' => ServiceJob::whereIn('store_id', $ids)->where('status', 'ready')
                ->with('store:id,name,city')->latest()->limit(8)->get(),
            'lowStock' => SparePart::whereIn('store_id', $ids)->where('is_active', true)->lowStock()
                ->with('store:id,name,city')->orderBy('stock_qty')->limit(8)->get(),
            'dueList' => ServiceJob::whereIn('store_id', $ids)->where('status', 'delivered')
                ->whereNotNull('next_service_date')->whereDate('next_service_date', '<=', today()->addDays(30))
                ->with('store:id,name,city')->orderBy('next_service_date')->limit(10)->get(),
        ]);
    }

    private function canManagePackage(Request $r, ServicePackage $package): bool {
        if ($r->user()->role === 'superadmin') return true;
        return $package->store_id !== null && in_array($package->store_id, $this->storeIds($r), true);
    }
    private function packageRules(Request $r): array {
        return [
            // Superadmin may leave store empty = platform package for every store.
            'store_id' => ['nullable', Rule::in($this->storeIds($r))],
            'name' => 'required|string|max:150', 'description' => 'nullable|string|max:600',
            'price' => 'required|numeric|min:0|max:1000000', 'duration_minutes' => 'required|integer|min:5|max:10080',
            'vehicle_type' => 'required|in:bike,car,both', 'is_active' => 'boolean', 'sort_order' => 'nullable|integer|min:0|max:999',
        ];
    }
    public function storePackage(Request $r) {
        $data = $r->validate($this->packageRules($r));
        if ($r->user()->role !== 'superadmin' && empty($data['store_id'])) {
            return back()->withErrors(['store_id' => 'Pick one of your stores for this package.'])->withInput();
        }
        ServicePackage::create($data);
        return redirect($this->prefix($r) . '/servicing')->with('success', 'Service package saved.');
    }
    public function updatePackage(Request $r, ServicePackage $package) {
        abort_unless($this->canManagePackage($r, $package), 404);
        $data = $r->validate($this->packageRules($r));
        if ($r->user()->role !== 'superadmin') $data['store_id'] = $package->store_id;
        $package->update($data);
        return redirect($this->prefix($r) . '/servicing')->with('success', 'Service package updated.');
    }
    public function destroyPackage(Request $r, ServicePackage $package) {
        abort_unless($this->canManagePackage($r, $package), 404);
        $package->delete();
        return back()->with('success', 'Service package deleted.');
    }

    // ---------- Backend: job cards ----------
    public function jobs(Request $r) {
        $ids = $this->storeIds($r);
        $jobs = ServiceJob::whereIn('store_id', $ids)->with(['store:id,name,city', 'package:id,name'])
            ->when($r->filled('status'), fn($q) => $q->where('status', $r->status))
            ->when($r->filled('store_id'), fn($q) => $q->where('store_id', $r->store_id))
            ->when($r->filled('source'), fn($q) => $q->where('source', $r->source))
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('job_code', 'like', '%' . $r->q . '%')
                ->orWhere('vehicle_registration', 'like', '%' . strtoupper($r->q) . '%')
                ->orWhere('customer_name', 'like', '%' . $r->q . '%')
                ->orWhere('customer_phone', 'like', '%' . $r->q . '%')))
            ->latest()->paginate(10)->withQueryString();
        return Inertia::render('panel/servicing/jobs', [
            'jobs' => $jobs, 'filters' => $r->only(['q', 'status', 'store_id', 'source']),
            'stores' => $this->stores($r), 'mechanics' => $this->mechanics($r),
            'packages' => ServicePackage::where('is_active', true)
                ->where(fn($q) => $q->whereNull('store_id')->orWhereIn('store_id', $ids))
                ->orderBy('sort_order')->get(['id', 'store_id', 'name', 'price', 'vehicle_type']),
            'stats' => WorkshopService::stats($ids),
        ]);
    }

    private function jobRules(Request $r, bool $walkIn): array {
        return [
            'store_id' => ['required', Rule::in($this->storeIds($r))],
            'customer_name' => 'required|string|max:120', 'customer_phone' => 'nullable|string|max:30',
            'vehicle_type' => 'required|in:bike,car',
            'vehicle_registration' => 'required|string|max:30', 'vehicle_model' => 'nullable|string|max:120',
            'package_id' => 'nullable|exists:service_packages,id',
            'issue_description' => 'nullable|string|max:1000',
            'scheduled_at' => 'nullable|date', 'pickup_drop' => 'nullable|in:none,pickup,drop,both',
            'pickup_address' => 'nullable|string|max:400', 'odometer_in' => 'nullable|integer|min:0',
            'mechanic_id' => 'nullable|exists:users,id', 'mechanic_name' => 'nullable|string|max:120',
            'status' => $walkIn ? 'nullable|in:booked,received' : 'prohibited',
        ];
    }

    public function storeJob(Request $r) { // walk-in counter job
        $data = $r->validate($this->jobRules($r, true));
        $job = $this->createJob($data, 'walk_in', $r->user()->id, $data['status'] ?? 'received');
        return redirect($this->prefix($r) . '/job-cards/' . $job->id)
            ->with('success', "Job card {$job->job_code} created.");
    }

    private function createJob(array $data, string $source, ?int $actorId, string $status = 'booked', ?int $customerId = null, ?Bike $bike = null): ServiceJob {
        return DB::transaction(function () use ($data, $source, $actorId, $status, $customerId, $bike) {
            $package = !empty($data['package_id']) ? ServicePackage::find($data['package_id']) : null;
            if ($package && $package->store_id !== null && $package->store_id !== (int) $data['store_id']) {
                abort(422, 'That package belongs to another store.');
            }
            $job = ServiceJob::create([
                'job_code' => WorkshopService::nextJobCode(),
                'store_id' => $data['store_id'], 'customer_id' => $customerId,
                'customer_name' => $data['customer_name'], 'customer_phone' => $data['customer_phone'] ?? null,
                'source' => $source, 'vehicle_type' => $data['vehicle_type'] ?? 'bike',
                'vehicle_registration' => strtoupper(str_replace(' ', '', $data['vehicle_registration'])),
                'vehicle_model' => $data['vehicle_model'] ?? null, 'bike_id' => $bike?->id,
                'package_id' => $package?->id, 'issue_description' => $data['issue_description'] ?? null,
                'scheduled_at' => $data['scheduled_at'] ?? now(), 'pickup_drop' => $data['pickup_drop'] ?? 'none',
                'pickup_address' => $data['pickup_address'] ?? null, 'status' => $status,
                'mechanic_id' => $data['mechanic_id'] ?? null,
                'mechanic_name' => ($data['mechanic_name'] ?? null) ?: (!empty($data['mechanic_id']) ? User::find($data['mechanic_id'])?->name : null),
                'odometer_in' => $data['odometer_in'] ?? $bike?->odometer,
                'created_by' => $actorId,
            ]);
            if ($package) {
                $this->workshop->addLabourLine($job, $package->name . ' (package)', 1, (float) $package->price, 18);
            }
            $this->workshop->event($job, $status, match ($source) {
                'rental' => 'Rental bike sent to service from the fleet.',
                'walk_in' => 'Walk-in job card created at the counter.',
                default => 'Service booked online by the customer.',
            }, $actorId);
            if ($bike) $this->workshop->syncRentalBike($job);
            return $job->refresh();
        });
    }

    public function showJob(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job)->load(['store:id,name,city,address,phone', 'package', 'bike:id,name,registration_number,status,image_path',
            'mechanic:id,name', 'items.part:id,name,sku,stock_qty,unit', 'events.creator:id,name']);
        return Inertia::render('panel/servicing/job-show', [
            'job' => $job,
            'parts' => SparePart::where('store_id', $job->store_id)->where('is_active', true)
                ->orderBy('name')->get(['id', 'name', 'sku', 'selling_price', 'gst_percent', 'stock_qty', 'unit']),
            'mechanics' => $this->mechanics($r),
            'history' => ServiceJob::where('vehicle_registration', $job->vehicle_registration)
                ->where('id', '!=', $job->id)
                ->when($r->user()->role !== 'superadmin', fn($q) => $q->whereIn('store_id', $this->storeIds($r)))
                ->with('store:id,name,city')->latest()->limit(10)->get(),
        ]);
    }

    public function transition(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job);
        $data = $r->validate(['status' => 'required|in:' . implode(',', ServiceJob::STATUSES), 'note' => 'nullable|string|max:400']);
        $this->workshop->transition($job, $data['status'], $r->user()->id, $data['note'] ?? null);
        return back()->with('success', "Job card {$job->job_code} moved to " . str_replace('_', ' ', $data['status']) . '.');
    }

    public function assignMechanic(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job);
        $data = $r->validate(['mechanic_id' => 'nullable|exists:users,id', 'mechanic_name' => 'nullable|string|max:120']);
        if (!empty($data['mechanic_id'])) {
            $mechanic = User::find($data['mechanic_id']);
            $data['mechanic_name'] = $data['mechanic_name'] ?: $mechanic?->name;
        }
        $job->update($data);
        $this->workshop->event($job, 'mechanic_assigned', 'Mechanic: ' . ($data['mechanic_name'] ?? 'unassigned'), $r->user()->id);
        return back()->with('success', 'Mechanic assigned.');
    }

    public function addItem(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job);
        abort_if(in_array($job->status, ['delivered', 'cancelled'], true), 422, 'This job card is closed.');
        $data = $r->validate([
            'kind' => 'required|in:labour,part',
            'description' => 'nullable|string|max:200', 'spare_part_id' => 'nullable|exists:spare_parts,id',
            'qty' => 'required|integer|min:1|max:999', 'unit_price' => 'nullable|numeric|min:0|max:1000000',
            'gst_percent' => 'nullable|numeric|min:0|max:100', 'is_additional' => 'nullable|boolean',
        ]);
        if ($data['kind'] === 'part') {
            $part = SparePart::where('store_id', $job->store_id)->find($data['spare_part_id'] ?? 0);
            if (!$part) return back()->withErrors(['spare_part_id' => 'Pick a part from this store.'])->withInput();
            $this->workshop->addPartLine($job, $part, $data['qty'], $data['unit_price'] ?? null,
                (bool) ($data['is_additional'] ?? false), $r->user()->id);
        } else {
            if (empty($data['description'])) return back()->withErrors(['description' => 'Describe the labour work.'])->withInput();
            $this->workshop->addLabourLine($job, $data['description'], $data['qty'],
                (float) ($data['unit_price'] ?? 0), (float) ($data['gst_percent'] ?? 18), (bool) ($data['is_additional'] ?? false));
        }
        return back()->with('success', $job->fresh()->needs_reapproval
            ? 'Additional work added — customer re-approval needed before work moves ahead.'
            : 'Line added to the estimate / bill.');
    }

    public function removeItem(Request $r, ServiceJob $job, int $item) {
        $job = $this->scopedJob($r, $job);
        abort_if(in_array($job->status, ['delivered', 'cancelled'], true), 422, 'This job card is closed.');
        $line = $job->items()->findOrFail($item);
        $this->workshop->removeItem($job, $line, $r->user()->id);
        return back()->with('success', 'Line removed' . ($line->kind === 'part' ? ' — part returned to stock.' : '.'));
    }

    public function approveEstimateCounter(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job);
        $this->workshop->approveEstimate($job, 'counter', $r->user()->id);
        return back()->with('success', 'Estimate approved at the counter — work can start.');
    }

    public function recordPayment(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job);
        $data = $r->validate([
            'amount_paid' => 'required|numeric|min:0|max:10000000',
            'payment_method' => 'required|in:cash,upi,card,pending',
            'next_service_km' => 'nullable|integer|min:0', 'next_service_date' => 'nullable|date',
        ]);
        $job->update($data);
        $this->workshop->recalcJob($job);
        $this->workshop->event($job, 'payment', 'Payment recorded: ₹' . number_format((float) $data['amount_paid'], 2)
            . ' via ' . strtoupper($data['payment_method']) . '.', $r->user()->id);
        return back()->with('success', 'Payment & next-service reminder saved.');
    }

    public function sendBikeToService(Request $r, Bike $bike) {
        abort_unless(in_array($bike->store_id, $this->storeIds($r), true), 404);
        $data = $r->validate([
            'issue_description' => 'nullable|string|max:1000', 'package_id' => 'nullable|exists:service_packages,id',
            'mechanic_id' => 'nullable|exists:users,id', 'mechanic_name' => 'nullable|string|max:120',
            'scheduled_at' => 'nullable|date',
        ]);
        if ($bike->status === 'on_trip') {
            return back()->withErrors(['issue_description' => 'This bike is on a trip — send it to service after it returns.']);
        }
        $open = ServiceJob::where('bike_id', $bike->id)->whereIn('status', ServiceJob::OPEN)->first();
        if ($open) {
            return redirect($this->prefix($r) . '/job-cards/' . $open->id)
                ->with('error', "This bike already has open job card {$open->job_code}.");
        }
        $job = $this->createJob([
            'store_id' => $bike->store_id, 'customer_name' => 'RideFlow fleet (' . ($bike->store->name ?? 'store') . ')',
            'customer_phone' => $bike->store->phone ?? null, 'vehicle_type' => $bike->vehicle_type ?? 'bike',
            'vehicle_registration' => $bike->registration_number, 'vehicle_model' => $bike->name,
            'package_id' => $data['package_id'] ?? null,
            'issue_description' => $data['issue_description'] ?? 'Scheduled fleet service.',
            'scheduled_at' => $data['scheduled_at'] ?? now(), 'pickup_drop' => 'none',
            'mechanic_id' => $data['mechanic_id'] ?? null,
                'mechanic_name' => ($data['mechanic_name'] ?? null) ?: (!empty($data['mechanic_id']) ? User::find($data['mechanic_id'])?->name : null),
        ], 'rental', $r->user()->id, 'received', null, $bike);
        return redirect($this->prefix($r) . '/job-cards/' . $job->id)
            ->with('success', "{$bike->name} sent to service — job card {$job->job_code}, bike marked maintenance.");
    }

    public function jobInvoice(Request $r, ServiceJob $job) {
        $job = $this->scopedJob($r, $job)->load(['store:id,name,city,address,phone', 'items', 'package:id,name']);
        return Inertia::render('servicing/invoice', ['kind' => 'job', 'job' => $job, 'sale' => null, 'layout' => 'panel']);
    }

    // ---------- Customer frontend ----------
    public function bookService(Request $r) {
        $stores = Store::where('is_active', true)->orderBy('name')->get(['id', 'name', 'city', 'address', 'phone']);
        return Inertia::render('customer/book-service', [
            'stores' => $stores,
            'packages' => ServicePackage::where('is_active', true)->orderBy('sort_order')->orderBy('price')
                ->get(['id', 'store_id', 'name', 'description', 'price', 'duration_minutes', 'vehicle_type']),
        ]);
    }

    public function storeServiceBooking(Request $r) {
        $data = $r->validate([
            'store_id' => 'required|exists:stores,id', 'vehicle_type' => 'required|in:bike,car',
            'vehicle_registration' => 'required|string|max:30', 'vehicle_model' => 'nullable|string|max:120',
            'package_id' => 'nullable|exists:service_packages,id', 'issue_description' => 'nullable|string|max:1000',
            'scheduled_at' => 'required|date|after:now', 'pickup_drop' => 'nullable|in:none,pickup,drop,both',
            'pickup_address' => 'nullable|string|max:400', 'odometer_in' => 'nullable|integer|min:0',
            'customer_phone' => 'nullable|string|max:30',
        ]);
        if (empty($data['package_id']) && empty(trim($data['issue_description'] ?? ''))) {
            return back()->withErrors(['issue_description' => 'Pick a service package or describe the issue.'])->withInput();
        }
        $user = $r->user();
        $job = $this->createJob([...$data, 'customer_name' => $user->name,
            'customer_phone' => $data['customer_phone'] ?? $user->phone], 'online', $user->id, 'booked', $user->id);
        return redirect('/my/services/' . $job->id)
            ->with('success', "Service booked — job card {$job->job_code}. We will confirm the estimate before any work starts.");
    }

    public function myServices(Request $r) {
        $jobs = ServiceJob::where('customer_id', $r->user()->id)
            ->with(['store:id,name,city', 'package:id,name'])->latest()->paginate(10)->withQueryString();
        return Inertia::render('customer/my-services', ['jobs' => $jobs]);
    }

    private function ownJob(Request $r, ServiceJob $job): ServiceJob {
        abort_unless($job->customer_id === $r->user()->id, 404);
        return $job;
    }

    public function myService(Request $r, ServiceJob $job) {
        $job = $this->ownJob($r, $job)->load(['store:id,name,city,address,phone', 'package', 'items', 'events']);
        return Inertia::render('customer/service-detail', [
            'job' => $job,
            'history' => ServiceJob::where('customer_id', $r->user()->id)
                ->where('vehicle_registration', $job->vehicle_registration)->where('id', '!=', $job->id)
                ->with('store:id,name,city')->latest()->limit(10)->get(),
        ]);
    }

    public function approveEstimateCustomer(Request $r, ServiceJob $job) {
        $job = $this->ownJob($r, $job);
        $this->workshop->approveEstimate($job, 'customer', $r->user()->id);
        return back()->with('success', 'Estimate approved — the workshop can start work now.');
    }

    public function rejectEstimateCustomer(Request $r, ServiceJob $job) {
        $job = $this->ownJob($r, $job);
        $this->workshop->rejectEstimate($job, $r->user()->id);
        return back()->with('success', 'Estimate rejected — the workshop will revise it.');
    }

    public function myServiceInvoice(Request $r, ServiceJob $job) {
        $job = $this->ownJob($r, $job)->load(['store:id,name,city,address,phone', 'items', 'package:id,name']);
        return Inertia::render('servicing/invoice', ['kind' => 'job', 'job' => $job, 'sale' => null, 'layout' => 'public']);
    }
}
