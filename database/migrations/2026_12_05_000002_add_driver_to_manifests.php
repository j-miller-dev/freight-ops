<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->string('driver_name')->nullable()->after('trailer_type');
            $table->string('driver_phone')->nullable()->after('driver_name');
            $table->boolean('driver_dg_licence')->default(false)->after('driver_phone');
        });
    }

    public function down(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->dropColumn(['driver_name', 'driver_phone', 'driver_dg_licence']);
        });
    }
};
