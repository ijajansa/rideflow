<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 5 — GPS: store geofence centre, bike immobilised state, location
 * history, on/off command audit log and GPS alerts.
 * All index names are explicit and <= 64 chars (MySQL identifier limit).
 */
return new class extends Migration {
    public function up(): void {
        Schema::table('stores', function (Blueprint $t) {
            $t->decimal('latitude', 10, 7)->nullable();
            $t->decimal('longitude', 10, 7)->nullable();
            $t->unsignedInteger('geofence_radius_km')->default(25);
        });
        Schema::table('bikes', function (Blueprint $t) {
            $t->boolean('is_immobilised')->default(false);
            $t->timestamp('immobilised_at')->nullable();
        });

        Schema::create('gps_locations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bike_id')->constrained()->cascadeOnDelete();
            $t->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $t->string('device_id', 80)->nullable();
            $t->decimal('latitude', 10, 7);
            $t->decimal('longitude', 10, 7);
            $t->decimal('speed_kmh', 6, 1)->default(0);
            $t->boolean('ignition')->default(false);
            $t->unsignedTinyInteger('battery_percent')->nullable();
            $t->string('source', 20)->default('provider'); // provider | simulator | manual
            $t->timestamp('recorded_at');
            $t->timestamps();
            $t->index(['bike_id', 'recorded_at'], 'gps_loc_bike_time_idx');
            $t->index(['booking_id', 'recorded_at'], 'gps_loc_booking_time_idx');
            $t->index('device_id', 'gps_loc_device_idx');
        });

        Schema::create('gps_commands', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bike_id')->constrained()->cascadeOnDelete();
            $t->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $t->string('command', 20); // immobilise | enable
            $t->string('reason', 500);
            $t->string('status', 20)->default('pending'); // success | failed | blocked
            $t->string('provider', 60)->nullable();
            $t->text('provider_response')->nullable();
            $t->decimal('speed_at_command', 6, 1)->nullable();
            $t->timestamps();
            $t->index(['bike_id', 'created_at'], 'gps_cmd_bike_time_idx');
        });

        Schema::create('gps_alerts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bike_id')->constrained()->cascadeOnDelete();
            $t->foreignId('store_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $t->string('type', 30); // geofence | overspeed | offline | overdue
            $t->string('message', 500);
            $t->decimal('latitude', 10, 7)->nullable();
            $t->decimal('longitude', 10, 7)->nullable();
            $t->timestamp('acknowledged_at')->nullable();
            $t->foreignId('acknowledged_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['bike_id', 'type', 'created_at'], 'gps_alert_bike_type_idx');
            $t->index(['store_id', 'acknowledged_at'], 'gps_alert_store_ack_idx');
        });
    }

    public function down(): void {
        Schema::dropIfExists('gps_alerts');
        Schema::dropIfExists('gps_commands');
        Schema::dropIfExists('gps_locations');
        Schema::table('bikes', function (Blueprint $t) {
            $t->dropColumn(['is_immobilised', 'immobilised_at']);
        });
        Schema::table('stores', function (Blueprint $t) {
            $t->dropColumn(['latitude', 'longitude', 'geofence_radius_km']);
        });
    }
};
