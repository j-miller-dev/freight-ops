<?php

namespace App\Http\Controllers\Photos;

use App\Enums\TrailerPhotoSection;
use App\Http\Controllers\Controller;
use App\Models\PhotoRequest;
use App\Support\Loading\TrailerPhotoPath;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The page a phone opens from the QR code. It tells an unknown or expired
 * link apart from a good one but reveals nothing about what it was for until
 * the person is signed in.
 */
class ShowPhotoLinkController extends Controller
{
    public function __invoke(Request $request, string $token, TrailerPhotoPath $paths): Response
    {
        $photoRequest = PhotoRequest::findByToken($token);
        $signedIn = $request->user() !== null;

        $label = null;
        $section = null;
        $sections = [];
        $remaining = 0;
        $expiresAt = null;

        if ($photoRequest !== null && $signedIn) {
            $expiresAt = $photoRequest->expires_at->toISOString();
            $remaining = max(0, $photoRequest->max_photos - $photoRequest->photos_taken);

            if ($photoRequest->kind === PhotoRequest::KIND_TRAILER) {
                $manifest = $photoRequest->manifest()->firstOrFail();
                $label = 'Trailer '.$paths->labelFor($manifest);
                $section = $photoRequest->section;

                if ($photoRequest->section === null) {
                    foreach (TrailerPhotoSection::cases() as $option) {
                        $sections[] = ['value' => $option->value, 'label' => $option->label()];
                    }
                }
            } elseif ($photoRequest->kind === PhotoRequest::KIND_TRAILER_FAULT) {
                $label = 'Trailer fault on '.$photoRequest->trailerFault()->firstOrFail()->getAttribute('trailer_label');
            } else {
                $label = 'Pallet '.$photoRequest->handlingUnit()->firstOrFail()->barcode;
            }
        }

        return Inertia::render('photo-link', [
            'token' => $token,
            'state' => $photoRequest === null ? 'invalid' : $photoRequest->status(),
            'signed_in' => $signedIn,
            'label' => $label,
            'section' => $section,
            'sections' => $sections,
            'remaining' => $remaining,
            'expires_at' => $expiresAt,
        ]);
    }
}
