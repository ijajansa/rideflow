<?php
namespace App\Http\Controllers;
use App\Models\Bike;
use App\Models\BikeCategory;
use App\Models\PlatformSetting;
use App\Models\Store;
use App\Services\PricingService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class PublicController extends Controller {
    public function home(Request $r) {
        // Phase 8: Bikes | Cars toggle (vehicle=bike|car; vehicle=all = mixed fleet).
        $vehicle = in_array($r->query('vehicle'), ['bike','car','all'], true) ? $r->query('vehicle') : 'bike';
        $sort = in_array($r->query('sort'), ['price_low','price_high','newest'], true) ? $r->query('sort') : 'recommended';
        $query = Bike::publiclyVisible()->with(['store:id,name,city,delivery_charge','category'])
            ->when($vehicle !== 'all', fn($q)=>$q->where('bikes.vehicle_type',$vehicle))
            ->when($r->filled('city'), fn($q)=>$q->whereHas('store', fn($s)=>$s->where('city',$r->city)))
            ->when($r->filled('category'), fn($q)=>$q->where('category_id',$r->category))
            ->when($r->filled('fuel'), fn($q)=>$q->where('fuel',$r->fuel))
            ->when($r->filled('transmission'), fn($q)=>$q->where('transmission',$r->transmission))
            ->when($r->filled('seats'), fn($q)=>$q->where('seats','>=',(int)$r->seats))
            ->when($r->query('driver') === '1', fn($q)=>$q->where(fn($w)=>$w
                ->where('bikes.driver_available', true)
                ->orWhere(fn($x)=>$x->whereNull('bikes.driver_available')
                    ->whereHas('category', fn($c)=>$c->where('driver_available', true)))))
            ->when($r->filled('q'), fn($q)=>$q->where(fn($w)=>$w->where('name','like','%'.$r->q.'%')->orWhere('model','like','%'.$r->q.'%')));
        if ($sort === 'price_low' || $sort === 'price_high') {
            $query->join('bike_categories', 'bike_categories.id', '=', 'bikes.category_id')
                ->orderBy('bike_categories.daily_price', $sort === 'price_low' ? 'asc' : 'desc')
                ->select('bikes.*');
        } elseif ($sort === 'newest') {
            $query->latest('bikes.id');
        } else {
            $query->orderByRaw("CASE WHEN bikes.status='available' THEN 0 ELSE 1 END")->latest('bikes.id');
        }
        $bikes = $query->paginate(12)->withQueryString();
        $cityCounts = Bike::publiclyVisible()
            ->when($vehicle !== 'all', fn($q)=>$q->where('bikes.vehicle_type',$vehicle))
            ->join('stores', 'stores.id', '=', 'bikes.store_id')
            ->selectRaw('stores.city as city, count(*) as total, min(bikes.id) as sample_bike_id')
            ->groupBy('stores.city')->orderByDesc('total')->get()
            ->map(fn($row) => ['city'=>$row->city, 'total'=>(int)$row->total]);
        $catQuery = BikeCategory::where('is_active',true)
            ->when($vehicle !== 'all', fn($q)=>$q->where('vehicle_type',$vehicle));
        return Inertia::render('public/home', [
            'bikes'=>$bikes,
            'vehicle'=>$vehicle,
            'cities'=>Store::where('is_active',true)->distinct()->orderBy('city')->pluck('city'),
            'cityCounts'=>$cityCounts,
            'categories'=>(clone $catQuery)->withCount(['bikes'=>fn($q)=>$q->publiclyVisible()])
                ->orderBy('sort_order')->get(),
            'filters'=>array_merge($r->only(['city','category','q','starts_at','ends_at','fuel','transmission','seats','driver']), ['sort'=>$sort,'vehicle'=>$vehicle]),
            'stats'=>['bikes'=>Bike::publiclyVisible()->where('status','available')
                        ->when($vehicle !== 'all', fn($q)=>$q->where('vehicle_type',$vehicle))->count(),
                      'total_bikes'=>Bike::publiclyVisible()
                        ->when($vehicle !== 'all', fn($q)=>$q->where('vehicle_type',$vehicle))->count(),
                      'cars_available'=>Bike::publiclyVisible()->where('vehicle_type','car')->where('status','available')->count(),
                      'bikes_available'=>Bike::publiclyVisible()->where('vehicle_type','bike')->where('status','available')->count(),
                      'stores'=>Store::where('is_active',true)->count(),
                      'cities'=>Store::where('is_active',true)->distinct()->count('city'),
                      'from_hourly'=>(float)((clone $catQuery)->min('hourly_price') ?? 0)],
        ]);
    }
    public function bike(Request $r, Bike $bike, PricingService $pricing) {
        abort_unless($bike->status !== 'inactive' && $bike->store->is_active && $bike->category->is_active, 404);
        $bike->load(['store.vendor:id,name','category']);
        $maxHours = max(1, (int)PlatformSetting::allSettings()['max_booking_days']) * 24;
        $hours = min($maxHours, max(1, (int)$r->query('hours', 24)));
        $similar = Bike::publiclyVisible()->where('category_id',$bike->category_id)->where('id','!=',$bike->id)
            ->with(['store:id,name,city','category'])->limit(3)->get();
        return Inertia::render('public/bike', ['bike'=>$bike,'quote'=>$pricing->quote($bike->category,$hours),'hours'=>$hours,'maxHours'=>$maxHours,'similar'=>$similar]);
    }

    /** SEO city landing page: /bike-rental/pune and /car-rental/pune. */
    public function city(Request $r, string $slug, string $vehicle = 'bike') {
        $vehicle = in_array($vehicle, ['bike','car'], true) ? $vehicle : 'bike';
        $noun = $vehicle === 'car' ? 'car' : 'bike';
        $city = Store::where('is_active', true)->distinct()->pluck('city')
            ->first(fn($c) => Str::slug($c) === $slug);
        abort_unless($city, 404);
        $stores = Store::where('is_active', true)->where('city', $city)->with('vendor:id,name')->get();
        $bikes = Bike::publiclyVisible()->where('vehicle_type', $vehicle)->whereHas('store', fn($q) => $q->where('city', $city))
            ->with(['store:id,name,city,delivery_charge','category'])
            ->orderByRaw("CASE WHEN bikes.status='available' THEN 0 ELSE 1 END")->latest('bikes.id')
            ->paginate(12)->withQueryString();
        $categories = BikeCategory::where('is_active', true)->where('vehicle_type', $vehicle)->orderBy('sort_order')->get();
        $settings = PlatformSetting::allSettings();
        $faqs = [
            ["How much does it cost to rent a {$noun} in {$city}?",
             "Hourly rentals start at ₹".number_format((float) $categories->min('hourly_price'))."/hour and daily rentals at ₹".number_format((float) $categories->min('daily_price'))."/day in {$city}. RideFlow always bills the cheapest mix of hourly, daily and weekly rates for your exact window, plus a refundable deposit shown upfront."],
            ["What documents do I need to rent a {$noun} in {$city}?",
             "Aadhaar card and a valid driving licence. Upload them once when you book; the {$city} store verifies them before confirming your booking."],
            ["Can the {$noun} be delivered to my location in {$city}?",
             "Yes — choose doorstep delivery at checkout for the store's delivery charge, or self-pickup free from the store."],
            ["How long can I rent a {$noun} for?",
             "From 1 hour up to ".($settings['max_booking_days'] ?? 30)." days. Extensions can be requested from your booking page during the trip."],
            ["When do I get my deposit back?",
             "After the trip-end inspection. Extra hours or damage (if any) are deducted with a clear breakup and the balance is refunded."],
        ];
        return Inertia::render('public/city', [
            'city' => $city, 'slug' => $slug, 'vehicle' => $vehicle, 'bikes' => $bikes, 'stores' => $stores,
            'categories' => $categories, 'faqs' => $faqs,
            'otherCities' => Store::where('is_active', true)->where('city', '!=', $city)
                ->distinct()->orderBy('city')->pluck('city')
                ->map(fn($c) => ['city' => $c, 'slug' => Str::slug($c)])->values(),
            'stats' => [
                'bikes' => Bike::publiclyVisible()->where('vehicle_type', $vehicle)->whereHas('store', fn($q) => $q->where('city', $city))->count(),
                'available' => Bike::publiclyVisible()->where('vehicle_type', $vehicle)->where('status', 'available')
                    ->whereHas('store', fn($q) => $q->where('city', $city))->count(),
                'stores' => $stores->count(),
                'from_hourly' => (float) $categories->min('hourly_price'),
                'from_daily' => (float) $categories->min('daily_price'),
            ],
        ]);
    }

    /** Dynamic sitemap: home, city landings and every publicly visible bike. */
    public function sitemap() {
        $urls = [['loc' => url('/'), 'changefreq' => 'daily', 'priority' => '1.0', 'lastmod' => now()->toDateString()]];
        foreach (Store::where('is_active', true)->distinct()->pluck('city') as $city) {
            foreach (['bike-rental','car-rental'] as $prefix) {
                $urls[] = ['loc' => url('/'.$prefix.'/'.Str::slug($city)), 'changefreq' => 'daily',
                    'priority' => '0.9', 'lastmod' => now()->toDateString()];
            }
        }
        foreach (Bike::publiclyVisible()->latest('updated_at')->limit(5000)->get(['id','vehicle_type','updated_at']) as $bike) {
            $urls[] = ['loc' => url(($bike->vehicle_type === 'car' ? '/cars/' : '/bikes/').$bike->id), 'changefreq' => 'weekly',
                'priority' => '0.7', 'lastmod' => $bike->updated_at?->toDateString()];
        }
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n"
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as $u) {
            $xml .= '  <url><loc>'.e($u['loc']).'</loc>'
                .($u['lastmod'] ? '<lastmod>'.$u['lastmod'].'</lastmod>' : '')
                .'<changefreq>'.$u['changefreq'].'</changefreq><priority>'.$u['priority'].'</priority></url>'."\n";
        }
        $xml .= '</urlset>'."\n";
        return response($xml, 200, ['Content-Type' => 'application/xml',
            'Cache-Control' => 'public, max-age=3600']);
    }

    public function robots() {
        $lines = ['User-agent: *', 'Allow: /',
            'Disallow: /admin', 'Disallow: /panel', 'Disallow: /my', 'Disallow: /login',
            'Disallow: /register', 'Disallow: /webhooks', '',
            'Sitemap: '.url('/sitemap.xml'), ''];
        return response(implode("\n", $lines), 200, ['Content-Type' => 'text/plain',
            'Cache-Control' => 'public, max-age=3600']);
    }
}
