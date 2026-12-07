<?php

namespace App\Http\Controllers\Photos;

use App\Actions\Photos\AcceptPhotoLinkUpload;
use App\Enums\TrailerPhotoSection;
use App\Exceptions\Photos\PhotoLinkUnavailable;
use App\Http\Controllers\Controller;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StorePhotoLinkUploadController extends Controller
{
    public function __invoke(Request $request, string $token, AcceptPhotoLinkUpload $action): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'image', 'max:15360'],
            'section' => ['nullable', Rule::enum(TrailerPhotoSection::class)],
        ]);

        try {
            $result = $action->handle(
                $token,
                SignedIn::user($request),
                $request->file('photo'),
                isset($validated['section']) ? TrailerPhotoSection::from($validated['section']) : null,
            );
        } catch (PhotoLinkUnavailable $unavailable) {
            return response()->json(['error' => [
                'code' => 'photo_link_'.$unavailable->reason,
                'message' => $unavailable->getMessage(),
            ]], $unavailable->status);
        }

        return response()->json(['data' => $result], 201);
    }
}
