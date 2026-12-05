<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('handling_units', function (Blueprint $table) {
            // How much dangerous goods the pallet carries, as declared on the DG
            // paperwork. Not the pallet's gross weight, and unknown until entered.
            $table->unsignedInteger('dg_quantity_kg')->nullable()->after('proper_shipping_name');
        });
    }

    public function down(): void
    {
        Schema::table('handling_units', function (Blueprint $table) {
            $table->dropColumn('dg_quantity_kg');
        });
    }
};
