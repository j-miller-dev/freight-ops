<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A key for one depot computer's photo helper. Only the hash is kept.
        Schema::create('photo_drop_keys', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name')->unique();
            $table->string('token_hash', 64)->unique();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();
        });

        // Photos the helper has sent that nobody has put on a trailer yet.
        Schema::create('photo_inbox_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('photo_drop_key_id')->constrained()->cascadeOnDelete();
            $table->string('disk_path');
            $table->string('original_filename')->nullable();
            $table->timestamp('taken_at')->nullable();
            $table->string('sha256', 64)->unique();
            $table->unsignedInteger('size_bytes');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_inbox_items');
        Schema::dropIfExists('photo_drop_keys');
    }
};
