<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One numbered seal on one side of one trailer unit (1 = A, 2 = B, 3 = C).
        Schema::create('manifest_seals', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('manifest_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('unit');
            $table->string('side', 12);
            $table->unsignedTinyInteger('position');
            $table->string('number', 30);
            $table->timestamps();

            $table->unique(['manifest_id', 'unit', 'side', 'position']);
        });

        // What a person typed onto a manifest's movement sheet. Everything the
        // app already knows is worked out fresh; only changes and hand-written
        // fields are kept here.
        Schema::create('manifest_movement_sheets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('manifest_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('data');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('manifest_movement_sheets');
        Schema::dropIfExists('manifest_seals');
    }
};
