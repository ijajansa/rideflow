<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('bikes', function (Blueprint $t) {
            $t->date('rc_expiry')->nullable()->after('puc_expiry');
        });
        Schema::table('users', function (Blueprint $t) {
            $t->text('address')->nullable()->after('phone');
            $t->string('city', 80)->nullable()->after('address');
            $t->string('pincode', 12)->nullable()->after('city');
        });
        Schema::create('customer_documents', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('type', 30); // aadhaar | driving_licence
            $t->string('number', 40)->nullable();
            $t->string('file_path')->nullable();
            $t->string('status', 20)->default('uploaded'); // uploaded|verified|rejected
            $t->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('verified_at')->nullable();
            $t->timestamps();
            $t->unique(['user_id','type'], 'custdoc_user_type_uq');
        });
        Schema::create('bookings', function (Blueprint $t) {
            $t->id();
            $t->string('booking_code', 24)->unique('bookings_code_uq');
            $t->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('bike_id')->constrained()->restrictOnDelete();
            $t->foreignId('store_id')->constrained()->restrictOnDelete();
            $t->foreignId('vendor_id')->constrained()->restrictOnDelete();
            $t->string('source', 20)->default('online'); // online|walk_in
            $t->string('status', 20)->default('pending')->index('bookings_status_idx'); // pending|confirmed|rejected|cancelled|completed
            $t->timestamp('starts_at'); $t->timestamp('ends_at');
            $t->unsignedInteger('duration_hours');
            $t->string('price_breakdown', 120)->nullable();
            $t->decimal('rent_amount', 12, 2); $t->decimal('deposit_amount', 12, 2)->default(0);
            $t->string('delivery_type', 20)->default('pickup'); // pickup|delivery
            $t->decimal('delivery_charge', 12, 2)->default(0);
            $t->text('delivery_address')->nullable(); $t->string('delivery_pincode', 12)->nullable();
            $t->decimal('total_amount', 12, 2); $t->decimal('amount_paid', 12, 2)->default(0);
            $t->string('payment_status', 20)->default('pending'); // pending|paid|pay_at_store|failed|refunded|partially_refunded
            $t->string('payment_method', 30)->nullable(); // test|pay_at_store|razorpay|cash|card|upi
            $t->string('payment_reference', 120)->nullable();
            $t->text('notes')->nullable();
            $t->timestamp('cancelled_at')->nullable();
            $t->decimal('cancellation_charge', 12, 2)->default(0);
            $t->decimal('refund_amount', 12, 2)->default(0);
            $t->timestamp('reminder_sent_at')->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['bike_id','starts_at','ends_at'], 'bookings_bike_window_idx');
            $t->index(['store_id','status'], 'bookings_store_status_idx');
            $t->index(['customer_id','status'], 'bookings_cust_status_idx');
            $t->index(['vendor_id','starts_at'], 'bookings_vendor_start_idx');
        });
        Schema::create('booking_payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $t->decimal('amount', 12, 2);
            $t->string('method', 30); $t->string('status', 20)->default('paid');
            $t->string('reference', 120)->nullable();
            $t->json('payload')->nullable();
            $t->timestamps();
            $t->index(['booking_id','status'], 'bpay_booking_status_idx');
        });
        Schema::create('notifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->string('type');
            $t->morphs('notifiable');
            $t->text('data');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });
    }
    public function down(): void {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('booking_payments');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('customer_documents');
        Schema::table('users', fn(Blueprint $t) => $t->dropColumn(['address','city','pincode']));
        Schema::table('bikes', fn(Blueprint $t) => $t->dropColumn('rc_expiry'));
    }
};
