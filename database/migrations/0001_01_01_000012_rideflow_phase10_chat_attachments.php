<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
/** Phase 10: chat image/file attachments (Reverb transport needs no other schema). */
return new class extends Migration {
    public function up(): void {
        Schema::table('messages', function (Blueprint $t) {
            $t->string('attachment_path')->nullable();
            $t->string('attachment_name', 200)->nullable();
            $t->string('attachment_mime', 100)->nullable();
            $t->unsignedInteger('attachment_size')->nullable();
        });
    }
    public function down(): void {
        Schema::table('messages', fn (Blueprint $t) => $t->dropColumn(
            ['attachment_path', 'attachment_name', 'attachment_mime', 'attachment_size']));
    }
};
