<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 9: OLX-style bike/car buy-sell marketplace — listings, offers,
 * deals, favourites, reports, blocks, reviews, conversations + messages
 * (polling chat now; phase 10 upgrades transport to Reverb sockets
 * without a schema change). Short explicit index names (MySQL 64 limit).
 */
return new class extends Migration {
    public function up(): void {
        Schema::create('sale_listings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $t->string('vehicle_type', 10)->default('bike'); // bike|car
            $t->string('brand', 80);
            $t->string('model', 120);
            $t->string('variant', 120)->nullable();
            $t->unsignedSmallInteger('year');
            $t->unsignedInteger('km_driven')->default(0);
            $t->string('fuel', 20)->default('petrol');
            $t->string('transmission', 20)->default('manual');
            $t->unsignedTinyInteger('owners_count')->default(1);
            $t->string('registration_city', 80)->nullable();
            $t->string('registration_state', 80)->nullable();
            $t->date('insurance_valid_until')->nullable();
            $t->decimal('expected_price', 12, 2);
            $t->boolean('negotiable')->default(true);
            $t->text('description')->nullable();
            $t->string('city', 80);
            $t->string('area', 120)->nullable();
            $t->string('contact_preference', 10)->default('chat'); // chat|phone|both
            $t->string('status', 20)->default('draft'); // draft|pending_approval|live|sold|expired|rejected
            $t->string('rejection_reason', 300)->nullable();
            $t->boolean('featured')->default(false);
            $t->decimal('listing_fee_amount', 10, 2)->default(0);
            $t->string('listing_fee_status', 10)->default('free'); // free|due|paid
            $t->decimal('featured_fee_amount', 10, 2)->default(0);
            $t->string('featured_fee_status', 10)->default('free');
            $t->unsignedInteger('views_count')->default(0);
            $t->timestamp('published_at')->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('sold_at')->nullable();
            $t->timestamps();
            $t->index(['status', 'vehicle_type'], 'sale_list_status_vtype_idx');
            $t->index(['city', 'status'], 'sale_list_city_status_idx');
            $t->index(['seller_id', 'status'], 'sale_list_seller_status_idx');
            $t->index('expires_at', 'sale_list_expires_idx');
        });

        Schema::create('sale_listing_photos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->string('path'); // storage path or public asset path (seed)
            $t->unsignedSmallInteger('sort_order')->default(0);
            $t->timestamps();
            $t->index(['sale_listing_id', 'sort_order'], 'sale_photo_list_sort_idx');
        });

        Schema::create('sale_offers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $t->decimal('amount', 12, 2);
            $t->string('message', 500)->nullable();
            // pending|countered|accepted|rejected|withdrawn|expired
            $t->string('status', 15)->default('pending');
            $t->decimal('counter_amount', 12, 2)->nullable();
            $t->string('counter_message', 500)->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('responded_at')->nullable();
            $t->timestamps();
            $t->index(['sale_listing_id', 'status'], 'sale_offer_list_status_idx');
            $t->index(['buyer_id', 'status'], 'sale_offer_buyer_status_idx');
        });

        Schema::create('sale_offer_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_offer_id')->constrained()->cascadeOnDelete();
            $t->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('type', 20); // offer|counter|accept|reject|withdraw|expire|deal
            $t->decimal('amount', 12, 2)->nullable();
            $t->string('message', 500)->nullable();
            $t->timestamps();
            $t->index('sale_offer_id', 'sale_offer_event_offer_idx');
        });

        Schema::create('sale_deals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->foreignId('sale_offer_id')->unique()->constrained()->cascadeOnDelete();
            $t->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $t->decimal('final_price', 12, 2);
            // accepted|meeting_confirmed|token_recorded|completed|cancelled
            $t->string('status', 20)->default('accepted');
            $t->timestamp('meeting_at')->nullable();
            $t->string('meeting_location', 200)->nullable();
            $t->decimal('token_amount', 12, 2)->nullable();
            $t->timestamp('buyer_confirmed_at')->nullable();
            $t->timestamp('seller_confirmed_at')->nullable();
            $t->timestamp('completed_at')->nullable();
            $t->string('cancel_reason', 300)->nullable();
            $t->timestamps();
            $t->index(['buyer_id', 'status'], 'sale_deal_buyer_status_idx');
            $t->index(['seller_id', 'status'], 'sale_deal_seller_status_idx');
        });

        Schema::create('sale_favourites', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['user_id', 'sale_listing_id'], 'sale_fav_user_list_unique');
        });

        Schema::create('sale_reports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            $t->string('reason', 40);
            $t->string('details', 500)->nullable();
            $t->string('status', 15)->default('open'); // open|resolved|dismissed
            $t->timestamps();
            $t->index(['status', 'created_at'], 'sale_report_status_idx');
        });

        Schema::create('user_blocks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('blocker_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('blocked_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['blocker_id', 'blocked_id'], 'user_block_pair_unique');
        });

        Schema::create('sale_reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_deal_id')->constrained()->cascadeOnDelete();
            $t->foreignId('reviewer_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('reviewee_id')->constrained('users')->cascadeOnDelete();
            $t->unsignedTinyInteger('rating'); // 1-5
            $t->string('comment', 500)->nullable();
            $t->timestamps();
            $t->unique(['sale_deal_id', 'reviewer_id'], 'sale_review_deal_reviewer_unique');
        });

        // Chat-ready records: phase 10 swaps polling for Reverb sockets.
        Schema::create('conversations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_listing_id')->constrained()->cascadeOnDelete();
            $t->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $t->timestamp('last_message_at')->nullable();
            $t->timestamps();
            $t->unique(['sale_listing_id', 'buyer_id'], 'conv_listing_buyer_unique');
            $t->index(['seller_id', 'last_message_at'], 'conv_seller_last_idx');
            $t->index(['buyer_id', 'last_message_at'], 'conv_buyer_last_idx');
        });

        Schema::create('messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $t->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('type', 15)->default('text'); // text|offer|system
            $t->decimal('amount', 12, 2)->nullable();
            $t->foreignId('sale_offer_id')->nullable()->constrained()->nullOnDelete();
            $t->text('body')->nullable();
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
            $t->index(['conversation_id', 'id'], 'msg_conv_id_idx');
        });
    }

    public function down(): void {
        foreach (['messages', 'conversations', 'sale_reviews', 'user_blocks', 'sale_reports',
            'sale_favourites', 'sale_deals', 'sale_offer_events', 'sale_offers',
            'sale_listing_photos', 'sale_listings'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
