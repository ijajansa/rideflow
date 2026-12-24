<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('customer_documents', function (Blueprint $t) {
            $t->string('rejection_reason', 255)->nullable()->after('status');
        });
    }
    public function down(): void {
        Schema::table('customer_documents', fn(Blueprint $t) => $t->dropColumn('rejection_reason'));
    }
};
