<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 8 — car rental, full fledged.
 * Vehicle generalisation: the existing `bikes` / `bike_categories` tables
 * become the unified vehicle + category tables (vehicle_type bike|car), so
 * bookings, trips, delivery, earnings, GPS, servicing and spare parts all
 * keep working unchanged for bikes and automatically cover cars.
 * All new columns are nullable/defaulted — existing rows are bikes.
 */
return new class extends Migration {
    public function up(): void {
        Schema::table('bike_categories', function (Blueprint $t) {
            $t->string('vehicle_type', 10)->default('bike')->index('bcat_vtype_idx');
            // Car rental terms (superadmin-only, like all category pricing).
            $t->unsignedInteger('km_per_day')->nullable();          // included km per billed day
            $t->decimal('extra_km_charge', 10, 2)->default(0);     // ₹ per km beyond the limit
            $t->boolean('driver_available')->default(false);        // with-driver option offered
            $t->decimal('driver_charge_per_day', 10, 2)->default(0);
        });
        Schema::table('bikes', function (Blueprint $t) {
            $t->string('vehicle_type', 10)->default('bike')->index('bikes_vtype_idx');
            // Car attributes (null for bikes).
            $t->unsignedTinyInteger('seats')->nullable();
            $t->boolean('ac')->default(false);
            $t->unsignedTinyInteger('luggage_bags')->nullable();
            $t->unsignedTinyInteger('doors')->nullable();
            // Per-vehicle overrides of the category rental terms (null = use category).
            $t->unsignedInteger('km_per_day')->nullable();
            $t->decimal('extra_km_charge', 10, 2)->nullable();
            $t->boolean('driver_available')->nullable();
            $t->decimal('driver_charge_per_day', 10, 2)->nullable();
            $t->string('fastag_note', 255)->nullable(); // e.g. "FASTag fitted — tolls billed at actuals"
            $t->index(['vehicle_type', 'status'], 'bikes_vtype_status_idx');
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->string('vehicle_type', 10)->default('bike')->index('bookings_vtype_idx');
            $t->string('driver_option', 20)->default('self_drive'); // self_drive | with_driver
            $t->decimal('driver_charge', 12, 2)->default(0);
            // Rental-term snapshots at booking time (later price edits never rewrite a booking).
            $t->unsignedInteger('km_per_day')->nullable();
            $t->decimal('extra_km_charge', 10, 2)->default(0);
            $t->unsignedInteger('included_km')->nullable();
            // Filled at trip end from the odometer readings.
            $t->unsignedInteger('driven_km')->nullable();
            $t->unsignedInteger('extra_km')->default(0);
            $t->decimal('extra_km_amount', 12, 2)->default(0);
        });
    }
    public function down(): void {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropIndex('bookings_vtype_idx');
            $t->dropColumn(['vehicle_type','driver_option','driver_charge','km_per_day',
                'extra_km_charge','included_km','driven_km','extra_km','extra_km_amount']);
        });
        Schema::table('bikes', function (Blueprint $t) {
            $t->dropIndex('bikes_vtype_status_idx');
            $t->dropIndex('bikes_vtype_idx');
            $t->dropColumn(['vehicle_type','seats','ac','luggage_bags','doors','km_per_day',
                'extra_km_charge','driver_available','driver_charge_per_day','fastag_note']);
        });
        Schema::table('bike_categories', function (Blueprint $t) {
            $t->dropIndex('bcat_vtype_idx');
            $t->dropColumn(['vehicle_type','km_per_day','extra_km_charge','driver_available','driver_charge_per_day']);
        });
    }
};
