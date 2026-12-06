<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $manifest_id
 * @property array<string, string> $data
 * @property int|null $updated_by
 */
class ManifestMovementSheet extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return ['data' => 'array'];
    }
}
