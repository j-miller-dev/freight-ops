<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TrailerFault;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ShowTrailerFaultPhotoController extends Controller
{
    public function __invoke(TrailerFault $trailerFault): StreamedResponse
    {
        Gate::authorize('viewOperationsBoard');

        abort_unless($trailerFault->photo_path !== null, 404);

        return Storage::disk(config('freight.photo_disk'))->response($trailerFault->photo_path);
    }
}
