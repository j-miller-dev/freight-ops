<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Damage is its own fact: the pallet's status is overwritten as it moves.
        Schema::table('handling_units', function (Blueprint $table) {
            $table->timestamp('damage_reported_at')->nullable();
            $table->foreignId('damage_attended_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::table('photo_requests', function (Blueprint $table) {
            $table->foreignUuid('trailer_fault_id')->nullable()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('photo_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('trailer_fault_id');
        });

        Schema::table('handling_units', function (Blueprint $table) {
            $table->dropConstrainedForeignId('damage_attended_by');
            $table->dropColumn('damage_reported_at');
        });
    }
};
