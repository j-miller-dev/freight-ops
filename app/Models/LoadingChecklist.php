<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\LoadingChecklistFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property list<array{key: string, note: string|null}> $exceptions
 * @property CarbonInterface $submitted_at
 */
#[Fillable(['manifest_id', 'exceptions', 'driver_present', 'strapper_name', 'loader_signature', 'loader_name', 'submitted_by', 'submitted_at'])]
class LoadingChecklist extends Model
{
    /** @use HasFactory<LoadingChecklistFactory> */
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
    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    protected function casts(): array
    {
        return [
            'exceptions' => 'array',
            'driver_present' => 'boolean',
            'submitted_at' => 'datetime',
        ];
    }
}
