<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $handling_unit_id
 * @property string $disk_path
 * @property CarbonInterface|null $taken_at
 * @property string $source
 * @property string|null $sha256
 * @property-read HandlingUnit $handlingUnit
 */
class HandlingUnitPhoto extends Model
{
    use HasUuids;

    /**
     * @return BelongsTo<HandlingUnit, $this>
     */
    public function handlingUnit(): BelongsTo
    {
        return $this->belongsTo(HandlingUnit::class);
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
            'taken_at' => 'datetime',
        ];
    }
}
