<?php

namespace App\Http\Controllers\Photos;

use App\Http\Controllers\Controller;
use App\Models\PhotoRequest;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** How many photos a code has taken so far, polled by the screen showing the QR code. */
class ShowPhotoRequestController extends Controller
{
    public function __invoke(Request $request, PhotoRequest $photoRequest): JsonResponse
    {
        abort_unless(
            (int) $photoRequest->requested_by === (int) SignedIn::user($request)->getKey() || Gate::allows('viewOperationsBoard'),
            403,
        );

        return response()->json(['data' => [
            'photos_taken' => $photoRequest->photos_taken,
            'max_photos' => $photoRequest->max_photos,
            'state' => $photoRequest->status(),
            'expires_at' => $photoRequest->expires_at->toISOString(),
        ]]);
    }
}
