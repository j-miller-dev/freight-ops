<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Holding lanes are retired. The tables and history stay; the lanes are just
 * switched off, and a runner who scans a pallet left in one is sent to its bay.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('locations')->where('type', 'holding_area')->update(['is_active' => false]);
    }

    public function down(): void
    {
        DB::table('locations')->where('type', 'holding_area')->update(['is_active' => true]);
    }
};
