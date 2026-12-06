<?php

namespace App\Models;

use App\Enums\CustomerFlagLevel;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $sender_name
 * @property CustomerFlagLevel $level
 * @property int|null $can_wait_days
 * @property int|null $overdue_after_hours
 * @property string|null $note
 * @property int|null $updated_by
 */
class CustomerFlag extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'level' => CustomerFlagLevel::class,
            'can_wait_days' => 'integer',
            'overdue_after_hours' => 'integer',
        ];
    }
}
