<?php

namespace Database\Factories;

use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<LoadingChecklist>
 */
class LoadingChecklistFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'manifest_id' => Manifest::factory(),
            'exceptions' => [],
            'driver_present' => true,
            'strapper_name' => 'Pat Strapper',
            'loader_signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'loader_name' => 'Jordan Loader',
            'submitted_by' => User::factory(),
            'submitted_at' => now(),
        ];
    }
}
