<?php

namespace App\Models;

use App\Enums\MustTravelReason;
use App\Enums\MustTravelUpdateKind;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One line of follow-up on a must travel. Who is looking for it and why it did
 * not go are read from the latest of these, not stored separately.
 *
 * @property int $user_id
 * @property MustTravelUpdateKind $kind
 * @property string|null $body
 * @property MustTravelReason|null $reason
 * @property CarbonInterface $created_at
 * @property-read User $user
 */
class MustTravelUpdate extends Model
{
    use HasUuids;

    protected $guarded = [];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    protected function casts(): array
    {
        return ['kind' => MustTravelUpdateKind::class, 'reason' => MustTravelReason::class];
    }
}
