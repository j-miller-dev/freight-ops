<?php

namespace App\Models;

use App\Enums\TrailerPhotoSection;
use Carbon\CarbonInterface;
use Database\Factories\TrailerPhotoFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property TrailerPhotoSection|null $section
 * @property CarbonInterface|null $taken_at
 * @property string $source
 * @property string|null $sha256
 */
class TrailerPhoto extends Model
{
    /** @use HasFactory<TrailerPhotoFactory> */
    use HasFactory;

    use HasUuids;

    /**
     * @return BelongsTo<Manifest, $this>
     */
    public function manifest(): BelongsTo
    {
        return $this->belongsTo(Manifest::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    protected function casts(): array
    {
        return [
            'section' => TrailerPhotoSection::class,
            'taken_at' => 'datetime',
        ];
    }
}
