<?php

namespace App\Support\Loading;

use App\Models\Manifest;
use App\Models\TrailerPhoto;

class TrailerPhotoCount
{
    public function for(Manifest $manifest): int
    {
        return TrailerPhoto::query()->where('manifest_id', $manifest->getKey())->count();
    }
}
