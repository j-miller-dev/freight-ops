<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A runner's time on a release run. One that has not left, and has been active
 * recently, holds one of the floor's places.
 *
 * @property string $release_run_id
 * @property int $user_id
 * @property CarbonImmutable $joined_at
 * @property CarbonImmutable $last_active_at
 * @property CarbonImmutable|null $left_at
 */
class ReleaseRunRunner extends Model
{
    use HasUuids;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<ReleaseRunRunner>  $query
     */
    public function scopeHoldingAPlace(Builder $query): void
    {
        $query->whereNull('left_at')
            ->where('last_active_at', '>', now()->subMinutes((int) config('freight.release_runner_idle_minutes')));
    }

    protected function casts(): array
    {
        return [
            'joined_at' => 'immutable_datetime',
            'last_active_at' => 'immutable_datetime',
            'left_at' => 'immutable_datetime',
        ];
    }
}
