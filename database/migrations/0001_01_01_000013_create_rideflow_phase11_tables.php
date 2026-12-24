<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 11 — customer spare-parts shop: part photos/description + online
 * part orders (items + tracking events). Short index names (<=64 chars).
 * Money: ex-GST unit price + GST % per line; delivery charge on header;
 * total = subtotal + GST + delivery.
 */
return new class extends Migration {
    public function up(): void {
        Schema::table('spare_parts', function (Blueprint $t) {
            $t->string('image_path')->nullable();
            $t->string('description', 600)->nullable();
            $t->index(['is_active', 'stock_qty'], 'rf_part_live_stock_idx');
            $t->index(['brand'], 'rf_part_brand_idx');
        });
        Schema::create('part_orders', function (Blueprint $t) {
            $t->id();
            $t->string('order_code', 30)->unique();
            $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('customer_name', 120);
            $t->string('customer_phone', 30)->nullable();
            $t->string('customer_email', 150)->nullable();
            $t->string('fulfillment', 15)->default('pickup'); // pickup|delivery
            $t->string('delivery_address', 500)->nullable();
            $t->string('delivery_city', 80)->nullable();
            $t->string('delivery_pincode', 12)->nullable();
            $t->decimal('subtotal', 12, 2)->default(0);
            $t->decimal('gst_total', 12, 2)->default(0);
            $t->decimal('delivery_charge', 10, 2)->default(0);
            $t->decimal('total', 12, 2)->default(0);
            $t->string('payment_method', 20)->default('pay_at_store'); // test|pay_at_store|razorpay
            $t->string('payment_status', 20)->default('pending'); // pending|paid|refunded
            $t->string('payment_reference', 120)->nullable();
            // placed|confirmed|packed|ready_for_pickup|out_for_delivery|delivered|cancelled
            $t->string('status', 25)->default('placed');
            $t->boolean('stock_deducted')->default(false);
            $t->string('notes', 500)->nullable();
            $t->string('cancel_reason', 300)->nullable();
            $t->timestamp('delivered_at')->nullable();
            $t->timestamp('cancelled_at')->nullable();
            $t->timestamps();
            $t->index(['store_id', 'status', 'created_at'], 'rf_porder_store_status_idx');
            $t->index(['customer_id', 'created_at'], 'rf_porder_cust_time_idx');
            $t->index(['status', 'created_at'], 'rf_porder_status_time_idx');
        });
        Schema::create('part_order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('part_order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('spare_part_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name_snapshot', 150);
            $t->string('sku_snapshot', 60)->nullable();
            $t->string('brand_snapshot', 80)->nullable();
            $t->string('image_snapshot')->nullable();
            $t->integer('qty');
            $t->decimal('unit_price', 10, 2);
            $t->decimal('gst_percent', 5, 2)->default(18);
            $t->decimal('line_subtotal', 12, 2);
            $t->decimal('line_gst', 12, 2);
            $t->decimal('line_total', 12, 2);
            $t->timestamps();
            $t->index(['part_order_id'], 'rf_poitem_order_idx');
            $t->index(['spare_part_id'], 'rf_poitem_part_idx');
        });
        Schema::create('part_order_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('part_order_id')->constrained()->cascadeOnDelete();
            $t->string('status', 25);
            $t->string('note', 400)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['part_order_id', 'created_at'], 'rf_poevt_order_time_idx');
        });
    }
    public function down(): void {
        Schema::dropIfExists('part_order_events');
        Schema::dropIfExists('part_order_items');
        Schema::dropIfExists('part_orders');
        Schema::table('spare_parts', function (Blueprint $t) {
            $t->dropIndex('rf_part_live_stock_idx');
            $t->dropIndex('rf_part_brand_idx');
            $t->dropColumn(['image_path', 'description']);
        });
    }
};
