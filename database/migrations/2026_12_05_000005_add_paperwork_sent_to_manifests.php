<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->timestamp('paperwork_sent_at')->nullable()->after('closed_at');
            $table->foreignId('paperwork_sent_by')
                ->nullable()
                ->after('paperwork_sent_at')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('paperwork_sent_by');
            $table->dropColumn('paperwork_sent_at');
        });
    }
};
