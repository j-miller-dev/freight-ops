<?php

namespace App\Models;

use App\Enums\LocationType;
use Database\Factories\LocationFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property LocationType $type
 * @property int|null $capacity
 * @property int|null $map_row
 * @property int|null $map_col
 * @property string|null $map_note
 */
class Location extends Model
{
    /** @use HasFactory<LocationFactory> */
    use HasFactory;

    use HasUuids;

    /**
     * @return BelongsTo<Depot, $this>
     */
    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    /**
     * @return BelongsTo<Depot, $this>
     */
    public function destinationDepot(): BelongsTo
    {
        return $this->belongsTo(Depot::class, 'destination_depot_id');
    }

    public function holdingCapacity(): int
    {
        return $this->capacity ?? (int) config('freight.holding_lane_capacity');
    }

    protected function casts(): array
    {
        return [
            'type' => LocationType::class,
            'lane' => 'integer',
            'capacity' => 'integer',
            'map_row' => 'integer',
            'map_col' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
