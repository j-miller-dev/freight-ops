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
        Schema::create('trailer_faults', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('manifest_id')->constrained()->cascadeOnDelete();
            // A snapshot of the trailer's name/rego at report time, not a link
            // to the trailers table - a contractor trailer often has no
            // Trailer record at all, only a rego typed onto the manifest.
            $table->string('trailer_label');
            $table->string('category');
            $table->text('note')->nullable();
            $table->string('photo_path')->nullable();
            $table->foreignId('reported_by')->constrained('users')->cascadeOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('trailer_faults');
    }
};
