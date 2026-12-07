<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property CarbonInterface $last_seen_at
 * @property-read User $user
 */
class ManifestPresence extends Model
{
    /** A heartbeat older than this means the person has left the manifest. */
    public const ACTIVE_FOR_SECONDS = 45;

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
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<ManifestPresence>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('last_seen_at', '>=', now()->subSeconds(self::ACTIVE_FOR_SECONDS));
    }

    protected function casts(): array
    {
        return [
            'last_seen_at' => 'datetime',
        ];
    }
}
