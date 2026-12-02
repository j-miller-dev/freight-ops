<?php

namespace App\Models;

use App\Enums\ReleaseRunReason;
use App\Enums\ReleaseRunStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Released freight for one destination, waiting to be run to its bay.
 *
 * @property string $destination_depot_id
 * @property ReleaseRunStatus $status
 * @property ReleaseRunReason $reason
 * @property CarbonImmutable|null $due_at
 * @property int|null $created_by
 * @property CarbonImmutable|null $completed_at
 * @property int|null $cancelled_by
 * @property CarbonImmutable|null $cancelled_at
 */
class ReleaseRun extends Model
{
    use HasUuids;

    /**
     * @return BelongsTo<Depot, $this>
     */
    public function destinationDepot(): BelongsTo
    {
        return $this->belongsTo(Depot::class, 'destination_depot_id');
    }

    /**
     * @return HasMany<ReleaseRunItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(ReleaseRunItem::class);
    }

    /**
     * @return HasMany<ReleaseRunRunner, $this>
     */
    public function runners(): HasMany
    {
        return $this->hasMany(ReleaseRunRunner::class);
    }

    protected function casts(): array
    {
        return [
            'status' => ReleaseRunStatus::class,
            'reason' => ReleaseRunReason::class,
            'due_at' => 'immutable_datetime',
            'completed_at' => 'immutable_datetime',
            'cancelled_at' => 'immutable_datetime',
        ];
    }
}
