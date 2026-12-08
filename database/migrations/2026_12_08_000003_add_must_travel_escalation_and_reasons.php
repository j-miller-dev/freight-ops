<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('must_travels', function (Blueprint $table): void {
            // When the supervisor was told, and for which departure.
            $table->timestamp('escalated_at')->nullable();
            $table->timestamp('escalated_for')->nullable();
        });

        Schema::table('must_travel_updates', function (Blueprint $table): void {
            $table->string('reason')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('must_travels', function (Blueprint $table): void {
            $table->dropColumn(['escalated_at', 'escalated_for']);
        });

        Schema::table('must_travel_updates', function (Blueprint $table): void {
            $table->dropColumn('reason');
        });
    }
};
