<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * These three columns are filtered bare (no other indexed column
     * narrows the scan first) by queries that run on every poll of the
     * Operations overview - manifests.status, handling_units.current_status
     * for exceptions, and trailer_faults.resolved_at for open faults - so
     * they were full table scans once there was enough data to notice.
     */
    public function up(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->index('status');
        });

        Schema::table('handling_units', function (Blueprint $table) {
            $table->index('current_status');
        });

        Schema::table('trailer_faults', function (Blueprint $table) {
            $table->index('resolved_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->dropIndex(['status']);
        });

        Schema::table('handling_units', function (Blueprint $table) {
            $table->dropIndex(['current_status']);
        });

        Schema::table('trailer_faults', function (Blueprint $table) {
            $table->dropIndex(['resolved_at']);
        });
    }
};
