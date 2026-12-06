<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A customer's standing priority: an admin hands a new customer a priority flag,
        // or marks stock freight that can sit for a day or two.
        Schema::create('customer_flags', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('sender_name')->unique();
            $table->string('level', 20);
            // How long stock freight may sit before it counts as overdue.
            $table->unsignedTinyInteger('can_wait_days')->nullable();
            // Overrides the default overdue time for this customer.
            $table->unsignedSmallInteger('overdue_after_hours')->nullable();
            $table->string('note')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_flags');
    }
};
