<?php
namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\PlatformSetting;
use App\Models\SaleDeal;
use App\Models\SaleListing;
use App\Models\SaleOffer;
use App\Models\SaleReport;
use App\Services\MarketplaceService;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Phase 9 backend: superadmin moderation + marketplace settings; vendor sees own marketplace activity. */
class MarketplacePanelController extends Controller {
    public function __construct(private MarketplaceService $market) {}

    public function index(Request $r) {
        $isSuperadmin = $r->user()->role === 'superadmin';
        $scope = fn($q) => $isSuperadmin ? $q : $q->where('seller_id', $r->user()->id);
        $listings = $scope(SaleListing::query())->with(['photos', 'seller:id,name,email'])
            ->when($r->filled('status'), fn($q) => $q->where('status', $r->status))
            ->when(in_array($r->vehicle, ['bike', 'car'], true), fn($q) => $q->where('vehicle_type', $r->vehicle))
            ->when($r->filled('q'), fn($q) => $q->where(fn($w) => $w
                ->where('brand', 'like', '%' . $r->q . '%')->orWhere('model', 'like', '%' . $r->q . '%')
                ->orWhere('city', 'like', '%' . $r->q . '%')))
            ->latest()->paginate(12)->withQueryString();
        $listings->getCollection()->transform(function ($l) {
            $data = $l->toArray();
            $data['listing_fee'] = $l->listing_fee_amount;
            $data['featured_fee'] = $l->featured_fee_amount;
            $data['listing_fee_paid'] = in_array($l->listing_fee_status, ['paid', 'free'], true);
            $data['featured_fee_paid'] = in_array($l->featured_fee_status, ['paid', 'free'], true);
            return $data;
        });
        $dealsQuery = SaleDeal::query();
        if (!$isSuperadmin) $dealsQuery->where(fn($q) => $q->where('seller_id', $r->user()->id)->orWhere('buyer_id', $r->user()->id));
        return Inertia::render('panel/marketplace', [
            'isSuperadmin' => $isSuperadmin,
            'filters' => $r->only(['status', 'q', 'vehicle']),
            'listings' => $listings,
            'reports' => $isSuperadmin
                ? SaleReport::with(['listing:id,brand,model,year,status', 'reporter:id,name'])
                    ->latest()->limit(30)->get()
                    ->map(fn($rep) => ['id' => $rep->id, 'reason' => $rep->reason, 'details' => $rep->details,
                        'status' => $rep->status, 'created_at' => $rep->created_at,
                        'listing' => $rep->listing ? ['id' => $rep->listing->id, 'title' => $rep->listing->title, 'status' => $rep->listing->status] : null,
                        'reporter' => ['name' => $rep->reporter?->name]])
                : [],
            'deals' => (clone $dealsQuery)->with(['listing.photos', 'buyer:id,name', 'seller:id,name'])
                ->latest()->limit(15)->get(),
            'stats' => [
                'live' => $scope(SaleListing::query())->where('status', 'live')->count(),
                'pending' => $scope(SaleListing::query())->where('status', 'pending_approval')->count(),
                'sold' => $scope(SaleListing::query())->where('status', 'sold')->count(),
                'expired' => $scope(SaleListing::query())->where('status', 'expired')->count(),
                'open_offers' => SaleOffer::whereIn('status', ['pending', 'countered'])
                    ->when(!$isSuperadmin, fn($q) => $q->whereHas('listing', fn($w) => $w->where('seller_id', $r->user()->id)))->count(),
                'deals_completed' => (clone $dealsQuery)->where('status', 'completed')->count(),
                'gmv' => (float) (clone $dealsQuery)->where('status', 'completed')->sum('final_price'),
                'listing_fees' => (float) $scope(SaleListing::query())->where('listing_fee_status', 'paid')->sum('listing_fee_amount'),
                'featured_fees' => (float) $scope(SaleListing::query())->where('featured_fee_status', 'paid')->sum('featured_fee_amount'),
                'open_reports' => $isSuperadmin ? SaleReport::where('status', 'open')->count() : 0,
            ],
            'settings' => [
                'marketplace_auto_approve' => PlatformSetting::allSettings()['marketplace_auto_approve'] ?? '0',
                'marketplace_listing_days' => PlatformSetting::allSettings()['marketplace_listing_days'] ?? '30',
                'marketplace_listing_fee' => PlatformSetting::allSettings()['marketplace_listing_fee'] ?? '0',
                'marketplace_featured_fee' => PlatformSetting::allSettings()['marketplace_featured_fee'] ?? '499',
                'marketplace_commission_percent' => PlatformSetting::allSettings()['marketplace_commission_percent'] ?? '0',
            ],
        ]);
    }

    public function approve(Request $r, SaleListing $listing) {
        $this->market->approve($listing, $r->user());
        return back()->with('success', 'Listing approved and live.');
    }
    public function reject(Request $r, SaleListing $listing) {
        $data = $r->validate(['reason' => 'required|string|max:300']);
        $this->market->reject($listing, $r->user(), $data['reason']);
        return back()->with('success', 'Listing rejected with reason sent to seller.');
    }
    public function feature(Request $r, SaleListing $listing) {
        $featured = !$listing->featured;
        $cfg = $this->market->settings();
        $listing->update(['featured' => $featured,
            'featured_fee_amount' => $featured ? $cfg['featured_fee'] : $listing->featured_fee_amount,
            'featured_fee_status' => $featured ? ($cfg['featured_fee'] > 0 ? 'due' : 'free') : $listing->featured_fee_status]);
        AuditLog::record('listing_featured', ($featured ? 'Featured: ' : 'Unfeatured: ') . $listing->title,
            $r->user(), null, 'sale_listing', $listing->id);
        return back()->with('success', $featured ? 'Listing featured ⭐' : 'Featured removed.');
    }
    public function recordFee(Request $r, SaleListing $listing) {
        $data = $r->validate(['type' => 'required|in:listing,featured']);
        $listing->update([$data['type'] . '_fee_status' => 'paid']);
        AuditLog::record('marketplace_fee_paid', ucfirst($data['type']) . ' fee recorded paid for ' . $listing->title,
            $r->user(), null, 'sale_listing', $listing->id);
        return back()->with('success', 'Fee recorded as paid.');
    }
    public function resolveReport(Request $r, SaleReport $report) {
        $data = $r->validate(['status' => 'nullable|in:resolved,dismissed']);
        $report->update(['status' => $data['status'] ?? 'resolved']);
        return back()->with('success', 'Report ' . $report->status . '.');
    }
    public function updateSettings(Request $r) {
        $data = $r->validate([
            'marketplace_auto_approve' => 'required|in:0,1',
            'marketplace_listing_days' => 'required|integer|min:1|max:365',
            'marketplace_listing_fee' => 'required|numeric|min:0|max:100000',
            'marketplace_featured_fee' => 'required|numeric|min:0|max:100000',
            'marketplace_commission_percent' => 'required|numeric|min:0|max:100',
        ]);
        PlatformSetting::putMany($data);
        return back()->with('success', 'Marketplace settings saved.');
    }
}
