<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('must_travels', function (Blueprint $table) {
            $table->uuid('id')->primary();
            // Joined to consignments by number, not by id: a number pasted before
            // the system knows it starts matching as soon as the order arrives.
            $table->string('connote_number')->unique();
            $table->foreignId('added_by')->constrained('users');
            $table->string('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('must_travels');
    }
};
