<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\HandlingUnitPhoto;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ShowHandlingUnitPhotoController extends Controller
{
    public function __invoke(HandlingUnitPhoto $handlingUnitPhoto): StreamedResponse
    {
        Gate::authorize('viewOperationsBoard');

        return Storage::disk('local')->response($handlingUnitPhoto->disk_path);
    }
}
