<?php

namespace App\Actions\Photos;

use App\Enums\TrailerPhotoSection;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\PhotoRequest;
use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Makes a short-lived link for taking photos of one trailer or one pallet on
 * a phone. The token is shown once (as a QR code) and only its hash is kept.
 */
class CreatePhotoRequest
{
    public const MINUTES_VALID = 15;

    // A B-double is shot side by side, unit by unit: about a dozen, and then some.
    public const MAX_TRAILER_PHOTOS = 20;

    public const MAX_PALLET_PHOTOS = 6;

    /**
     * @return array{request: PhotoRequest, token: string}
     */
    public function forManifest(Manifest $manifest, ?TrailerPhotoSection $section, User $requestedBy): array
    {
        $request = $this->blank(PhotoRequest::KIND_TRAILER, self::MAX_TRAILER_PHOTOS, $requestedBy, $token = Str::random(40));
        $request->manifest_id = $manifest->getKey();
        $request->section = $section?->value;
        $request->save();

        return ['request' => $request, 'token' => $token];
    }

    /**
     * @return array{request: PhotoRequest, token: string}
     */
    public function forHandlingUnit(HandlingUnit $handlingUnit, User $requestedBy): array
    {
        $request = $this->blank(PhotoRequest::KIND_HANDLING_UNIT, self::MAX_PALLET_PHOTOS, $requestedBy, $token = Str::random(40));
        $request->handling_unit_id = $handlingUnit->getKey();
        $request->save();

        return ['request' => $request, 'token' => $token];
    }

    /**
     * A fault record holds one photo, so the link takes one.
     *
     * @return array{request: PhotoRequest, token: string}
     */
    public function forTrailerFault(TrailerFault $fault, User $requestedBy): array
    {
        $request = $this->blank(PhotoRequest::KIND_TRAILER_FAULT, 1, $requestedBy, $token = Str::random(40));
        $request->trailer_fault_id = $fault->getKey();
        $request->save();

        return ['request' => $request, 'token' => $token];
    }

    private function blank(string $kind, int $max, User $requestedBy, string $token): PhotoRequest
    {
        $request = new PhotoRequest;
        $request->token_hash = PhotoRequest::hashToken($token);
        $request->kind = $kind;
        $request->requested_by = $requestedBy->getKey();
        $request->max_photos = $max;
        $request->photos_taken = 0;
        $request->expires_at = now()->addMinutes(self::MINUTES_VALID);

        return $request;
    }
}
