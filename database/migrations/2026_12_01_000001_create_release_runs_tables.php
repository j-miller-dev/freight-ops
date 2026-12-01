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
        // Released freight waiting to be run from the holding lanes to its bay.
        Schema::create('release_runs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('destination_depot_id')->constrained('depots');
            $table->string('status')->default('open')->index();
            $table->timestamp('due_at')->nullable();
            // Empty when the system creates the run itself.
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
        });

        Schema::create('release_run_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('release_run_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('handling_unit_id')->constrained()->cascadeOnDelete();
            $table->foreignId('moved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('moved_at')->nullable();
            $table->timestamps();
            $table->unique(['release_run_id', 'handling_unit_id']);
        });

        Schema::create('release_run_runners', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('release_run_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('joined_at');
            $table->timestamp('last_active_at');
            $table->timestamp('left_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('release_run_runners');
        Schema::dropIfExists('release_run_items');
        Schema::dropIfExists('release_runs');
    }
};
