<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * A photo the depot helper sent in, waiting for a scaler to put it on a trailer.
 *
 * @property string $photo_drop_key_id
 * @property string $disk_path
 * @property string|null $original_filename
 * @property CarbonInterface|null $taken_at
 * @property string $sha256
 * @property int $size_bytes
 */
class PhotoInboxItem extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'taken_at' => 'datetime',
            'size_bytes' => 'integer',
        ];
    }
}
