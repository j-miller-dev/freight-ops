<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A connote someone has asked to get out tonight. Where it is and whether it
 * has gone are never stored: they are read from the pallets each time.
 *
 * @property string $connote_number
 * @property int|null $added_by
 * @property string|null $note
 * @property CarbonInterface|null $escalated_at
 * @property CarbonInterface|null $escalated_for
 * @property CarbonInterface $created_at
 */
class MustTravel extends Model
{
    use HasUuids;

    // Eloquent would otherwise look for "must_travel".
    protected $table = 'must_travels';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['escalated_at' => 'datetime', 'escalated_for' => 'datetime'];
    }

    /**
     * @return BelongsTo<Consignment, $this>
     */
    public function consignment(): BelongsTo
    {
        return $this->belongsTo(Consignment::class, 'connote_number', 'connote_number');
    }

    /**
     * @return HasMany<MustTravelUpdate, $this>
     */
    public function updates(): HasMany
    {
        return $this->hasMany(MustTravelUpdate::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function addedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'added_by');
    }
}
