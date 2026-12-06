<?php

namespace App\Models;

use App\Enums\TrailerFaultCategory;
use Carbon\CarbonInterface;
use Database\Factories\TrailerFaultFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property TrailerFaultCategory $category
 * @property CarbonInterface|null $resolved_at
 */
class TrailerFault extends Model
{
    /** @use HasFactory<TrailerFaultFactory> */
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
    public function reportedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function resolvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    protected function casts(): array
    {
        return [
            'category' => TrailerFaultCategory::class,
            'resolved_at' => 'datetime',
        ];
    }
}
