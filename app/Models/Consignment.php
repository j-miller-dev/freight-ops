<?php

namespace App\Models;

use Database\Factories\ConsignmentFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

/**
 * @property-read Depot $destinationDepot
 */
class Consignment extends Model
{
    /** @use HasFactory<ConsignmentFactory> */
    use HasFactory;

    use HasUuids;

    /**
     * @return BelongsTo<Depot, $this>
     */
    public function destinationDepot(): BelongsTo
    {
        return $this->belongsTo(Depot::class, 'destination_depot_id');
    }

    /**
     * @return HasMany<HandlingUnit, $this>
     */
    public function handlingUnits(): HasMany
    {
        return $this->hasMany(HandlingUnit::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function heldBackBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'held_back_by');
    }

    /**
     * @return HasMany<ConsignmentHoldBackEvent, $this>
     */
    public function holdBackEvents(): HasMany
    {
        return $this->hasMany(ConsignmentHoldBackEvent::class);
    }

    public function isHeldBack(): bool
    {
        return $this->held_back_at !== null;
    }

    /**
     * @return HasManyThrough<ManifestItem, HandlingUnit, $this>
     */
    public function manifestItems(): HasManyThrough
    {
        return $this->hasManyThrough(
            ManifestItem::class,
            HandlingUnit::class,
            'consignment_id',
            'handling_unit_id',
        );
    }

    public function loadedCount(): int
    {
        return $this->manifestItems()->count();
    }

    protected function casts(): array
    {
        return [
            'item_count' => 'integer',
            'held_back_at' => 'datetime',
        ];
    }
}
