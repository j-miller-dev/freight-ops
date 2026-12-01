<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $release_run_id
 * @property string $handling_unit_id
 * @property int|null $moved_by
 * @property CarbonImmutable|null $moved_at
 */
class ReleaseRunItem extends Model
{
    use HasUuids;

    /**
     * @return BelongsTo<ReleaseRun, $this>
     */
    public function releaseRun(): BelongsTo
    {
        return $this->belongsTo(ReleaseRun::class);
    }

    /**
     * @return BelongsTo<HandlingUnit, $this>
     */
    public function handlingUnit(): BelongsTo
    {
        return $this->belongsTo(HandlingUnit::class);
    }

    protected function casts(): array
    {
        return ['moved_at' => 'immutable_datetime'];
    }
}
