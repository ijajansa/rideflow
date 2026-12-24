<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('vendors', function (Blueprint $t) {
            $t->id(); $t->string('name'); $t->string('slug')->unique('vendors_slug_uq');
            $t->string('email')->nullable(); $t->string('phone', 30)->nullable();
            $t->string('status', 20)->default('active')->index('vendors_status_idx');
            $t->text('notes')->nullable(); $t->timestamps();
        });
        Schema::create('stores', function (Blueprint $t) {
            $t->id(); $t->foreignId('vendor_id')->constrained()->cascadeOnDelete();
            $t->string('name'); $t->string('city', 80)->index('stores_city_idx');
            $t->text('address')->nullable(); $t->string('phone', 30)->nullable(); $t->string('email')->nullable();
            $t->decimal('delivery_charge', 10, 2)->default(0);
            $t->boolean('is_active')->default(true)->index('stores_active_idx');
            $t->timestamps(); $t->index(['vendor_id','is_active'], 'stores_vendor_active_idx');
        });
        Schema::create('users', function (Blueprint $t) {
            $t->id(); $t->string('name'); $t->string('email')->unique('users_email_uq');
            $t->string('phone', 30)->nullable();
            $t->string('role', 30)->default('customer')->index('users_role_idx'); // superadmin|vendor|store_manager|customer
            $t->foreignId('vendor_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('store_id')->nullable()->constrained()->nullOnDelete();
            $t->string('status', 20)->default('active');
            $t->timestamp('email_verified_at')->nullable(); $t->string('password');
            $t->rememberToken(); $t->timestamps();
        });
        Schema::create('password_reset_tokens', function (Blueprint $t) { $t->string('email')->primary(); $t->string('token'); $t->timestamp('created_at')->nullable(); });
        Schema::create('sessions', function (Blueprint $t) {
            $t->string('id')->primary(); $t->foreignId('user_id')->nullable()->index('sessions_user_idx');
            $t->string('ip_address', 45)->nullable(); $t->text('user_agent')->nullable();
            $t->longText('payload'); $t->integer('last_activity')->index('sessions_activity_idx');
        });
        Schema::create('bike_categories', function (Blueprint $t) {
            $t->id(); $t->string('name'); $t->string('slug')->unique('bcat_slug_uq');
            $t->text('description')->nullable();
            $t->decimal('hourly_price', 10, 2); $t->decimal('daily_price', 10, 2); $t->decimal('weekly_price', 10, 2);
            $t->decimal('deposit_amount', 10, 2)->default(0);
            $t->boolean('is_active')->default(true); $t->unsignedInteger('sort_order')->default(0);
            $t->timestamps();
        });
        Schema::create('bikes', function (Blueprint $t) {
            $t->id(); $t->foreignId('store_id')->constrained()->cascadeOnDelete();
            $t->foreignId('category_id')->constrained('bike_categories')->restrictOnDelete();
            $t->string('name'); $t->string('model')->nullable();
            $t->string('registration_number', 30)->unique('bikes_reg_uq');
            $t->unsignedSmallInteger('year')->nullable();
            $t->string('fuel', 20)->default('petrol'); $t->string('transmission', 20)->default('manual');
            $t->unsignedSmallInteger('cc')->nullable();
            $t->string('image_path')->nullable();
            $t->unsignedInteger('odometer')->default(0);
            $t->date('insurance_expiry')->nullable(); $t->date('puc_expiry')->nullable();
            $t->string('status', 20)->default('available')->index('bikes_status_idx'); // available|on_trip|maintenance|inactive
            $t->string('gps_device_id', 80)->nullable()->index('bikes_gps_idx');
            $t->text('description')->nullable(); $t->timestamps();
            $t->index(['store_id','status'], 'bikes_store_status_idx');
            $t->index(['category_id','status'], 'bikes_cat_status_idx');
        });
        Schema::create('platform_settings', function (Blueprint $t) {
            $t->id(); $t->string('key', 80)->unique('psettings_key_uq'); $t->text('value')->nullable(); $t->timestamps();
        });
    }
    public function down(): void {
        foreach (['platform_settings','bikes','bike_categories','sessions','password_reset_tokens','users','stores','vendors'] as $t) Schema::dropIfExists($t);
    }
};
