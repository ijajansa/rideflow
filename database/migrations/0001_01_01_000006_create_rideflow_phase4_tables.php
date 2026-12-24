<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        if (!Schema::hasColumn('vendors','commission_percent')) {
            Schema::table('vendors', fn(Blueprint $t)=>$t->decimal('commission_percent',5,2)->nullable());
        }
        if (!Schema::hasTable('delivery_tasks')) {
            Schema::create('delivery_tasks', function (Blueprint $t) {
                $t->id();
                $t->foreignId('booking_id')->constrained()->cascadeOnDelete();
                $t->foreignId('vendor_id')->constrained()->cascadeOnDelete();
                $t->foreignId('store_id')->constrained()->cascadeOnDelete();
                $t->string('kind',20); // delivery | return_pickup
                $t->string('status',30)->default('scheduled'); // scheduled|out_for_delivery|delivered|collected|cancelled
                $t->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
                $t->string('assigned_name')->nullable();
                $t->dateTime('scheduled_at');
                $t->dateTime('completed_at')->nullable();
                $t->string('address',500)->nullable();
                $t->string('pincode',12)->nullable();
                $t->decimal('charge',12,2)->default(0);
                $t->boolean('charge_collected')->default(false);
                $t->string('notes',500)->nullable();
                $t->timestamps();
                $t->unique(['booking_id','kind'],'dt_booking_kind_unique');
                $t->index(['store_id','scheduled_at'],'dt_store_sched_idx');
                $t->index(['status','scheduled_at'],'dt_status_sched_idx');
                $t->index(['assigned_to','status'],'dt_assignee_idx');
            });
        }
        if (!Schema::hasTable('vendor_payouts')) {
            Schema::create('vendor_payouts', function (Blueprint $t) {
                $t->id();
                $t->foreignId('vendor_id')->constrained()->cascadeOnDelete();
                $t->decimal('amount',12,2);
                $t->string('method',30)->default('bank');
                $t->string('reference')->nullable();
                $t->string('notes',500)->nullable();
                $t->date('paid_at');
                $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $t->timestamps();
                $t->index(['vendor_id','paid_at'],'vp_vendor_paid_idx');
            });
        }
    }
    public function down(): void {
        Schema::dropIfExists('vendor_payouts');
        Schema::dropIfExists('delivery_tasks');
        if (Schema::hasColumn('vendors','commission_percent')) Schema::table('vendors', fn(Blueprint $t)=>$t->dropColumn('commission_percent'));
    }
};
