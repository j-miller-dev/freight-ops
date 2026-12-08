<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A short-lived, single-purpose link for adding photos to one trailer or one
 * pallet from a phone. The token itself is never stored, only its hash.
 *
 * @property string $kind
 * @property string|null $manifest_id
 * @property string|null $section
 * @property string|null $handling_unit_id
 * @property string|null $trailer_fault_id
 * @property int $requested_by
 * @property int $max_photos
 * @property int $photos_taken
 * @property CarbonInterface $expires_at
 */
class PhotoRequest extends Model
{
    use HasUuids;

    public const KIND_TRAILER = 'trailer';

    public const KIND_HANDLING_UNIT = 'handling_unit';

    public const KIND_TRAILER_FAULT = 'trailer_fault';

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    public static function findByToken(string $token): ?self
    {
        return self::query()->where('token_hash', self::hashToken($token))->first();
    }

    /** @return 'ok'|'expired'|'full' */
    public function status(): string
    {
        if ($this->expires_at->isPast()) {
            return 'expired';
        }

        return $this->photos_taken >= $this->max_photos ? 'full' : 'ok';
    }

    /**
     * @return BelongsTo<Manifest, $this>
     */
    public function manifest(): BelongsTo
    {
        return $this->belongsTo(Manifest::class);
    }

    /**
     * @return BelongsTo<HandlingUnit, $this>
     */
    public function handlingUnit(): BelongsTo
    {
        return $this->belongsTo(HandlingUnit::class);
    }

    /**
     * @return BelongsTo<TrailerFault, $this>
     */
    public function trailerFault(): BelongsTo
    {
        return $this->belongsTo(TrailerFault::class);
    }

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'max_photos' => 'integer',
            'photos_taken' => 'integer',
        ];
    }
}
