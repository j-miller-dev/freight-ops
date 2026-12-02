<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('release_runs', function (Blueprint $table) {
            // Why the run exists: a person released it, its due day arrived, or a trailer is leaving.
            $table->string('reason')->default('manual')->after('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('release_runs', function (Blueprint $table) {
            $table->dropColumn('reason');
        });
    }
};
