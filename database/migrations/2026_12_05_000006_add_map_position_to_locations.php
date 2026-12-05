<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            // Where the area sits on the runner map: a simple grid, row 1 / column 1 top left.
            $table->unsignedTinyInteger('map_row')->nullable()->after('capacity');
            $table->unsignedTinyInteger('map_col')->nullable()->after('map_row');
            // A hint for runners, e.g. "Past the scaler hut, on the left".
            $table->string('map_note')->nullable()->after('map_col');
        });
    }

    public function down(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            $table->dropColumn(['map_row', 'map_col', 'map_note']);
        });
    }
};
