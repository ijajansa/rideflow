<?php
namespace App\Console\Commands;
use App\Models\AuditLog;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorPayout;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Remove seeded demo data before go-live.
 *
 * Safety: DRY-RUN by default (prints exactly what would be deleted).
 * Real deletion needs --force AND a real (non-demo) superadmin account,
 * so you can never lock yourself out. Categories/pricing and platform
 * settings are kept — the platform needs them on day one.
 */
class RemoveDemoCommand extends Command {
    protected $signature = 'rideflow:remove-demo {--force : Actually delete (default is a dry-run)}';
    protected $description = 'Remove seeded demo vendors/stores/bikes/bookings/users (dry-run unless --force)';

    public const DEMO_EMAILS = [
        'superadmin@rideflow.test', 'vendor@deccanrides.test', 'vendor@southwheel.test',
        'manager@pune.rideflow.test', 'customer@rideflow.test', 'priya@rideflow.test',
        'rahul@rideflow.test', 'delivery@pune.rideflow.test', 'delivery@blr.rideflow.test',
    ];
    public const DEMO_VENDOR_SLUGS = ['deccan-rides', 'southwheel-rentals'];
    public const DEMO_BOOKING_PREFIXES = ['RFDEMO', 'RFHIST', 'RFDEL', 'RFWALK'];
    public const DEMO_PAYOUT_REFS = ['UTR-DEMO-DECCAN-001', 'UTR-DEMO-SOUTHWHEEL-001'];

    private function demoBookings() {
        return Booking::where(function ($q) {
            foreach (self::DEMO_BOOKING_PREFIXES as $prefix) $q->orWhere('booking_code', 'like', $prefix.'%');
        });
    }

    public function handle(): int {
        $demoUsers = User::whereIn('email', self::DEMO_EMAILS);
        $demoVendors = Vendor::whereIn('slug', self::DEMO_VENDOR_SLUGS);
        $demoStores = Store::whereIn('vendor_id', (clone $demoVendors)->pluck('id'));
        $demoBikes = Bike::whereIn('store_id', (clone $demoStores)->pluck('id'));
        $counts = [
            'demo bookings' => $this->demoBookings()->count(),
            'demo bikes' => (clone $demoBikes)->count(),
            'demo stores' => (clone $demoStores)->count(),
            'demo vendors' => (clone $demoVendors)->count(),
            'demo users' => (clone $demoUsers)->count(),
            'demo payouts' => VendorPayout::whereIn('reference', self::DEMO_PAYOUT_REFS)->count(),
        ];
        $this->info('Demo data found:');
        foreach ($counts as $label => $n) $this->line("  {$label}: {$n}");
        $this->line('  kept: bike categories + pricing, platform settings, all non-demo records.');

        if (!$this->option('force')) {
            $this->warn('DRY-RUN — nothing deleted. Re-run with --force to delete (a real superadmin must exist first).');
            return self::SUCCESS;
        }
        $realSuperadmin = User::where('role', 'superadmin')
            ->whereNotIn('email', self::DEMO_EMAILS)->exists();
        if (!$realSuperadmin) {
            $this->error('Refusing to delete: no real (non-demo) superadmin account exists. '
                .'Create one first (see docs/DEPLOYMENT.md go-live checklist), then re-run with --force.');
            return self::FAILURE;
        }
        DB::transaction(function () {
            // Bookings first (payments/photos/damage/extensions/delivery tasks cascade).
            $this->demoBookings()->get()->each->delete();
            VendorPayout::whereIn('reference', self::DEMO_PAYOUT_REFS)->delete();
            $vendorIds = Vendor::whereIn('slug', self::DEMO_VENDOR_SLUGS)->pluck('id');
            $storeIds = Store::whereIn('vendor_id', $vendorIds)->pluck('id');
            // Any remaining bookings on demo bikes/stores block bike deletion (restrict FK).
            Booking::whereIn('store_id', $storeIds)->get()->each->delete();
            Bike::whereIn('store_id', $storeIds)->get()->each->delete(); // GPS rows cascade
            User::whereIn('email', self::DEMO_EMAILS)->get()->each->delete(); // documents/notifications cascade or null
            Store::whereIn('id', $storeIds)->get()->each->delete();
            Vendor::whereIn('id', $vendorIds)->get()->each->delete();
        });
        AuditLog::record('demo.removed', 'Demo data removed via rideflow:remove-demo --force: '
            .collect($counts)->map(fn($n, $k) => "{$k}={$n}")->implode(', ').'.');
        $this->info('Demo data removed. Categories, pricing and platform settings were kept.');
        return self::SUCCESS;
    }
}
