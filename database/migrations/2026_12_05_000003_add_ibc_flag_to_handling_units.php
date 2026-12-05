<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('handling_units', function (Blueprint $table) {
            $table->timestamp('ibc_flagged_at')->nullable()->after('is_food');
            $table->foreignId('ibc_flagged_by')
                ->nullable()
                ->after('ibc_flagged_at')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('handling_units', function (Blueprint $table) {
            $table->dropConstrainedForeignId('ibc_flagged_by');
            $table->dropColumn('ibc_flagged_at');
        });
    }
};
