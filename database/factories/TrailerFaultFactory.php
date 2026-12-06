<?php

namespace Database\Factories;

use App\Enums\TrailerFaultCategory;
use App\Models\Manifest;
use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TrailerFault>
 */
class TrailerFaultFactory extends Factory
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
            'trailer_label' => 'F-Ops '.fake()->unique()->numberBetween(1, 999),
            'category' => fake()->randomElement(TrailerFaultCategory::cases()),
            'note' => null,
            'photo_path' => null,
            'reported_by' => User::factory(),
            'resolved_at' => null,
            'resolved_by' => null,
        ];
    }

    public function resolved(): static
    {
        return $this->state(fn (array $attributes) => [
            'resolved_at' => now(),
            'resolved_by' => User::factory(),
        ]);
    }
}
