<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 7 — servicing (packages, job cards) + spare parts (catalogue,
 * stock ledger, counter sales). Explicit short index names (<=64 chars).
 * Money is ex-GST unit price + GST % per line; totals stored on the header.
 */
return new class extends Migration {
    public function up(): void {
        Schema::create('spare_parts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->string('name', 150);
            $t->string('sku', 60);
            $t->string('brand', 80)->nullable();
            $t->string('category', 60)->nullable(); // engine|brakes|electrical|tyres|body|filters|oils|other
            $t->string('compatible_vehicles', 300)->nullable();
            $t->decimal('purchase_price', 10, 2)->default(0);
            $t->decimal('selling_price', 10, 2)->default(0);
            $t->decimal('gst_percent', 5, 2)->default(18);
            $t->integer('stock_qty')->default(0);
            $t->integer('low_stock_threshold')->default(5);
            $t->string('unit', 20)->default('pc');
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['store_id', 'sku'], 'rf_part_store_sku_uq');
            $t->index(['store_id', 'stock_qty'], 'rf_part_store_stock_idx');
            $t->index(['store_id', 'category'], 'rf_part_store_cat_idx');
            $t->index(['store_id', 'created_at'], 'rf_part_store_created_idx');
        });

        Schema::create('part_stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('spare_part_id')->constrained()->cascadeOnDelete();
            $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->string('type', 20); // purchase|adjustment|sale|job_use|job_return|sale_return
            $t->integer('qty_change');
            $t->integer('qty_after');
            $t->decimal('unit_cost', 10, 2)->nullable();
            $t->string('supplier', 150)->nullable();
            $t->string('invoice_no', 80)->nullable();
            $t->string('reason', 300)->nullable();
            $t->string('reference', 80)->nullable(); // sale code / job code
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['spare_part_id', 'created_at'], 'rf_stock_part_time_idx');
            $t->index(['store_id', 'created_at'], 'rf_stock_store_time_idx');
            $t->index(['reference'], 'rf_stock_ref_idx');
        });

        Schema::create('part_sales', function (Blueprint $t) {
            $t->id();
            $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->string('sale_code', 30)->unique();
            $t->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('customer_name', 120);
            $t->string('customer_phone', 30)->nullable();
            $t->decimal('subtotal', 12, 2)->default(0);
            $t->decimal('gst_total', 12, 2)->default(0);
            $t->decimal('total', 12, 2)->default(0);
            $t->string('payment_method', 20)->default('cash'); // cash|upi|card|pending
            $t->string('payment_status', 20)->default('paid'); // paid|pending
            $t->foreignId('sold_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['store_id', 'created_at'], 'rf_psale_store_time_idx');
            $t->index(['customer_phone'], 'rf_psale_phone_idx');
        });

        Schema::create('part_sale_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('part_sale_id')->constrained()->cascadeOnDelete();
            $t->foreignId('spare_part_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name_snapshot', 150);
            $t->string('sku_snapshot', 60)->nullable();
            $t->integer('qty');
            $t->decimal('unit_price', 10, 2);
            $t->decimal('gst_percent', 5, 2)->default(18);
            $t->decimal('line_subtotal', 12, 2);
            $t->decimal('line_gst', 12, 2);
            $t->decimal('line_total', 12, 2);
            $t->timestamps();
            $t->index(['part_sale_id'], 'rf_psitem_sale_idx');
        });

        Schema::create('service_packages', function (Blueprint $t) {
            $t->id();
            // null store = platform package (superadmin), visible at every store.
            $t->foreignId('store_id')->nullable()->constrained()->cascadeOnDelete();
            $t->string('name', 150);
            $t->string('description', 600)->nullable();
            $t->decimal('price', 10, 2)->default(0); // ex-GST labour
            $t->integer('duration_minutes')->default(60);
            $t->string('vehicle_type', 10)->default('both'); // bike|car|both
            $t->boolean('is_active')->default(true);
            $t->integer('sort_order')->default(0);
            $t->timestamps();
            $t->index(['store_id', 'is_active'], 'rf_pkg_store_active_idx');
        });

        Schema::create('service_jobs', function (Blueprint $t) {
            $t->id();
            $t->string('job_code', 30)->unique();
            $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('customer_name', 120);
            $t->string('customer_phone', 30)->nullable();
            $t->string('source', 15)->default('online'); // online|walk_in|rental
            $t->string('vehicle_type', 10)->default('bike'); // bike|car
            $t->string('vehicle_registration', 30);
            $t->string('vehicle_model', 120)->nullable();
            $t->foreignId('bike_id')->nullable()->constrained()->nullOnDelete(); // rental fleet link
            $t->foreignId('package_id')->nullable()->constrained('service_packages')->nullOnDelete();
            $t->string('issue_description', 1000)->nullable();
            $t->timestamp('scheduled_at')->nullable();
            $t->string('pickup_drop', 10)->default('none'); // none|pickup|drop|both
            $t->string('pickup_address', 400)->nullable();
            // booked|received|inspection|approved|in_progress|quality_check|ready|delivered|cancelled
            $t->string('status', 20)->default('booked');
            $t->foreignId('mechanic_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('mechanic_name', 120)->nullable();
            $t->integer('odometer_in')->nullable();
            $t->string('estimate_status', 15)->default('pending'); // pending|approved|rejected
            $t->timestamp('estimate_approved_at')->nullable();
            $t->string('estimate_approved_by', 60)->nullable(); // customer|counter
            $t->boolean('needs_reapproval')->default(false);
            $t->decimal('labour_total', 12, 2)->default(0);
            $t->decimal('parts_total', 12, 2)->default(0);
            $t->decimal('gst_total', 12, 2)->default(0);
            $t->decimal('grand_total', 12, 2)->default(0);
            $t->decimal('amount_paid', 12, 2)->default(0);
            $t->string('payment_method', 20)->nullable(); // cash|upi|card|pending
            $t->string('payment_status', 15)->default('pending'); // pending|partial|paid
            $t->integer('next_service_km')->nullable();
            $t->date('next_service_date')->nullable();
            $t->timestamp('delivered_at')->nullable();
            $t->timestamp('cancelled_at')->nullable();
            $t->string('notes', 1000)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['store_id', 'status', 'created_at'], 'rf_job_store_status_idx');
            $t->index(['customer_id', 'created_at'], 'rf_job_cust_time_idx');
            $t->index(['vehicle_registration', 'created_at'], 'rf_job_reg_time_idx');
            $t->index(['bike_id', 'status'], 'rf_job_bike_status_idx');
            $t->index(['store_id', 'scheduled_at'], 'rf_job_store_sched_idx');
            $t->index(['next_service_date'], 'rf_job_nextsvc_idx');
        });

        Schema::create('service_job_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('service_job_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 10); // labour|part
            $t->foreignId('spare_part_id')->nullable()->constrained()->nullOnDelete();
            $t->string('description', 200);
            $t->string('sku_snapshot', 60)->nullable();
            $t->integer('qty')->default(1);
            $t->decimal('unit_price', 10, 2)->default(0); // bill price snapshot, ex-GST
            $t->decimal('gst_percent', 5, 2)->default(18);
            $t->decimal('line_subtotal', 12, 2)->default(0);
            $t->decimal('line_gst', 12, 2)->default(0);
            $t->decimal('line_total', 12, 2)->default(0);
            $t->boolean('is_additional')->default(false);
            $t->boolean('stock_deducted')->default(false);
            $t->timestamps();
            $t->index(['service_job_id', 'kind'], 'rf_jobitem_job_kind_idx');
        });

        Schema::create('service_job_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('service_job_id')->constrained()->cascadeOnDelete();
            $t->string('status', 30);
            $t->string('note', 400)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['service_job_id', 'created_at'], 'rf_jobevt_job_time_idx');
        });
    }

    public function down(): void {
        Schema::dropIfExists('service_job_events');
        Schema::dropIfExists('service_job_items');
        Schema::dropIfExists('service_jobs');
        Schema::dropIfExists('service_packages');
        Schema::dropIfExists('part_sale_items');
        Schema::dropIfExists('part_sales');
        Schema::dropIfExists('part_stock_movements');
        Schema::dropIfExists('spare_parts');
    }
};
