<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $manifest_id
 * @property int $unit
 * @property string $side
 * @property int $position
 * @property string $number
 */
class ManifestSeal extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'unit' => 'integer',
            'position' => 'integer',
        ];
    }
}
