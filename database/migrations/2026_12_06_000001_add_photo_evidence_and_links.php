<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trailer_photos', function (Blueprint $table) {
            // When the photo was actually taken (from the camera), not when it was uploaded.
            $table->timestamp('taken_at')->nullable()->after('original_filename');
            // loader (in the app), bulk (admin import), or qr (a phone link).
            $table->string('source')->default('loader')->after('taken_at');
            // A fingerprint of the file, so a changed photo or a double upload shows.
            $table->string('sha256', 64)->nullable()->after('source');
            $table->index(['manifest_id', 'sha256']);
        });

        // Damage photos hang off the pallet, which may not be on a manifest yet.
        Schema::create('handling_unit_photos', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('handling_unit_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->cascadeOnDelete();
            $table->string('disk_path');
            $table->string('original_filename')->nullable();
            $table->timestamp('taken_at')->nullable();
            $table->string('source')->default('loader');
            $table->string('sha256', 64)->nullable();
            $table->timestamps();
        });

        // A short-lived link to add photos to one thing from a phone. Only the
        // hash of the token is stored, so a database copy cannot be used to upload.
        Schema::create('photo_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('token_hash', 64)->unique();
            $table->string('kind');
            $table->foreignUuid('manifest_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('section')->nullable();
            $table->foreignUuid('handling_unit_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('requested_by')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('max_photos');
            $table->unsignedTinyInteger('photos_taken')->default(0);
            $table->timestamp('expires_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_requests');
        Schema::dropIfExists('handling_unit_photos');

        Schema::table('trailer_photos', function (Blueprint $table) {
            $table->dropIndex(['manifest_id', 'sha256']);
            $table->dropColumn(['taken_at', 'source', 'sha256']);
        });
    }
};
