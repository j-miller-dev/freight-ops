<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // What a cuber measures. Null until something measures the piece.
        Schema::table('handling_units', function (Blueprint $table) {
            $table->unsignedSmallInteger('length_cm')->nullable()->after('weight_kg');
            $table->unsignedSmallInteger('width_cm')->nullable()->after('length_cm');
        });
    }

    public function down(): void
    {
        Schema::table('handling_units', function (Blueprint $table) {
            $table->dropColumn(['length_cm', 'width_cm']);
        });
    }
};
