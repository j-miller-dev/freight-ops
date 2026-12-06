<?php

namespace Database\Factories;

use App\Enums\TrailerPhotoSection;
use App\Models\Manifest;
use App\Models\TrailerPhoto;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TrailerPhoto>
 */
class TrailerPhotoFactory extends Factory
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
            'uploaded_by' => User::factory(),
            'section' => fake()->randomElement(TrailerPhotoSection::cases()),
            'disk_path' => 'trailer-photos/'.fake()->uuid().'.jpg',
            'original_filename' => 'photo.jpg',
        ];
    }
}
