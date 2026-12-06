<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A B-double runs two trailers; the sync supplies the first rego, the second is entered on the movement sheet.
        Schema::table('manifests', function (Blueprint $table) {
            $table->string('trailer_registration_b')->nullable()->after('trailer_registration');
        });
    }

    public function down(): void
    {
        Schema::table('manifests', function (Blueprint $table) {
            $table->dropColumn('trailer_registration_b');
        });
    }
};
