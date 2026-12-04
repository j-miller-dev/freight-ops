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
        Schema::create('loading_checklists', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('manifest_id')->unique()->constrained()->cascadeOnDelete();
            // Only what's wrong goes here - everything not listed passed, so a
            // clean load costs the loader nothing beyond a signature.
            $table->json('exceptions');
            $table->boolean('driver_present')->nullable();
            $table->string('strapper_name')->nullable();
            $table->longText('loader_signature');
            $table->string('loader_name');
            $table->foreignId('submitted_by')->constrained('users')->cascadeOnDelete();
            $table->timestamp('submitted_at');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('loading_checklists');
    }
};
