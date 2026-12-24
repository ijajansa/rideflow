<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('bookings', function (Blueprint $t) {
            $t->timestamp('trip_started_at')->nullable()->after('ends_at');
            $t->timestamp('trip_ended_at')->nullable()->after('trip_started_at');
            $t->unsignedInteger('start_odometer')->nullable();
            $t->unsignedInteger('end_odometer')->nullable();
            $t->string('start_fuel', 30)->nullable();
            $t->string('end_fuel', 30)->nullable();
            $t->text('trip_start_notes')->nullable();
            $t->text('trip_end_notes')->nullable();
            $t->unsignedInteger('extra_hours')->default(0);
            $t->decimal('extra_hours_amount', 12, 2)->default(0);
            $t->decimal('damage_amount', 12, 2)->default(0);
            $t->boolean('accident_flag')->default(false);
            $t->unsignedInteger('early_return_minutes')->default(0);
            $t->decimal('early_return_refund', 12, 2)->default(0);
            $t->decimal('extra_payable_amount', 12, 2)->default(0);
            $t->timestamp('settled_at')->nullable();
            $t->string('settlement_method', 30)->nullable();
            $t->string('settlement_reference', 120)->nullable();
            $t->timestamp('overdue_alerted_at')->nullable();
            $t->index(['status','ends_at'], 'bookings_status_ends_idx');
        });
        Schema::create('trip_photos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $t->string('phase', 10); // start | end
            $t->string('angle', 10); // front | back | left | right
            $t->string('file_path');
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['booking_id','phase','angle'], 'tripphoto_bk_phase_angle_uq');
        });
        Schema::create('damage_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $t->string('angle', 10)->nullable();
            $t->string('description', 255);
            $t->decimal('amount', 12, 2)->default(0);
            $t->boolean('is_accident')->default(false);
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['booking_id'], 'damage_booking_idx');
        });
        Schema::create('booking_extensions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $t->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('old_ends_at');
            $t->timestamp('new_ends_at');
            $t->text('reason')->nullable();
            $t->string('status', 20)->default('pending')->index('bkext_status_idx'); // pending|approved|rejected
            $t->decimal('amount', 12, 2)->default(0);
            $t->string('price_breakdown', 120)->nullable();
            $t->string('payment_status', 20)->default('due'); // due|paid
            $t->string('payment_method', 30)->nullable();
            $t->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('decided_at')->nullable();
            $t->timestamps();
            $t->index(['booking_id','status'], 'bkext_booking_status_idx');
        });
    }
    public function down(): void {
        Schema::dropIfExists('booking_extensions');
        Schema::dropIfExists('damage_items');
        Schema::dropIfExists('trip_photos');
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropIndex('bookings_status_ends_idx');
            $t->dropColumn(['trip_started_at','trip_ended_at','start_odometer','end_odometer','start_fuel','end_fuel',
                'trip_start_notes','trip_end_notes','extra_hours','extra_hours_amount','damage_amount','accident_flag',
                'early_return_minutes','early_return_refund','extra_payable_amount','settled_at','settlement_method',
                'settlement_reference','overdue_alerted_at']);
        });
    }
};
