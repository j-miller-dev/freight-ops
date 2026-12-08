<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('must_travel_updates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('must_travel_id')->constrained('must_travels')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users');
            $table->string('kind');
            $table->string('body')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('must_travel_updates');
    }
};
