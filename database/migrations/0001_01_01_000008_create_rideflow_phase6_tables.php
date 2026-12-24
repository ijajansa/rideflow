<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 6 — audit log, web-push subscriptions, newest-first booking indexes.
 * All index names are explicit and <= 64 chars (MySQL identifier limit).
 */
return new class extends Migration {
    public function up(): void {
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('action', 60); // booking.created | document.verified | booking.confirmed | settlement.approved | bike.immobilise | bike.enable | payout.recorded | ...
            $t->string('subject_type', 40)->nullable(); // booking | bike | vendor | document
            $t->unsignedBigInteger('subject_id')->nullable();
            $t->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('store_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('vendor_id')->nullable()->constrained()->nullOnDelete();
            $t->string('description', 500);
            $t->json('meta')->nullable();
            $t->string('ip_address', 45)->nullable();
            $t->timestamps();
            $t->index(['action', 'created_at'], 'audit_action_time_idx');
            $t->index(['store_id', 'created_at'], 'audit_store_time_idx');
            $t->index(['booking_id', 'created_at'], 'audit_booking_time_idx');
            $t->index(['user_id', 'created_at'], 'audit_user_time_idx');
        });

        Schema::create('push_subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('endpoint');
            $t->char('endpoint_hash', 64)->unique();
            $t->string('p256dh', 255);
            $t->string('auth', 255);
            $t->string('user_agent', 255)->nullable();
            $t->timestamp('last_used_at')->nullable();
            $t->timestamps();
            $t->index(['user_id', 'created_at'], 'push_sub_user_idx');
        });

        // Newest-first lists everywhere (my bookings / backend / polling).
        Schema::table('bookings', function (Blueprint $t) {
            $t->index(['customer_id', 'created_at'], 'rf_bk_cust_created_idx');
            $t->index(['store_id', 'created_at'], 'rf_bk_store_created_idx');
            $t->index(['bike_id', 'starts_at', 'ends_at'], 'rf_bk_bike_window_idx');
        });
    }

    public function down(): void {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropIndex('rf_bk_cust_created_idx');
            $t->dropIndex('rf_bk_store_created_idx');
            $t->dropIndex('rf_bk_bike_window_idx');
        });
        Schema::dropIfExists('push_subscriptions');
        Schema::dropIfExists('audit_logs');
    }
};
