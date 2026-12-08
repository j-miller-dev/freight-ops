<?php

namespace App\Actions\Photos;

use App\Actions\Loading\StoreHandlingUnitPhoto;
use App\Actions\Loading\StoreTrailerFaultPhoto;
use App\Actions\Loading\StoreTrailerPhoto;
use App\Enums\TrailerPhotoSection;
use App\Exceptions\Photos\PhotoLinkUnavailable;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\PhotoRequest;
use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * Takes one photo from a phone link, but only from a signed-in user, only
 * before the link expires, and only up to the number it allows. The photo
 * is stored against the exact trailer or pallet the link was made for, so
 * a phone can never choose where it lands.
 */
class AcceptPhotoLinkUpload
{
    public function __construct(
        private readonly StoreTrailerPhoto $trailerPhotos,
        private readonly StoreHandlingUnitPhoto $unitPhotos,
        private readonly StoreTrailerFaultPhoto $faultPhotos,
    ) {}

    /**
     * @return array{photos_taken: int, max_photos: int}
     */
    public function handle(string $token, User $user, UploadedFile $file, ?TrailerPhotoSection $chosenSection): array
    {
        return DB::transaction(function () use ($token, $user, $file, $chosenSection): array {
            $request = PhotoRequest::query()
                ->where('token_hash', PhotoRequest::hashToken($token))
                ->lockForUpdate()
                ->first();

            if ($request === null) {
                throw PhotoLinkUnavailable::invalid();
            }

            match ($request->status()) {
                'expired' => throw PhotoLinkUnavailable::expired(),
                'full' => throw PhotoLinkUnavailable::full(),
                default => null,
            };

            if ($request->kind === PhotoRequest::KIND_TRAILER) {
                $manifest = Manifest::query()->findOrFail($request->manifest_id);

                if (! $user->can('load', $manifest)) {
                    throw PhotoLinkUnavailable::forbidden();
                }

                // A link made for one section can only add that section.
                $section = $request->section !== null ? TrailerPhotoSection::from($request->section) : $chosenSection;

                $this->trailerPhotos->handle($manifest, $user, $file, $section, now(), 'qr');
            } elseif ($request->kind === PhotoRequest::KIND_TRAILER_FAULT) {
                $this->faultPhotos->handle(TrailerFault::query()->findOrFail($request->trailer_fault_id), $file);
            } else {
                $unit = HandlingUnit::query()->findOrFail($request->handling_unit_id);

                $this->unitPhotos->handle($unit, $user, $file, now(), 'qr');
            }

            $request->photos_taken++;
            $request->save();

            return ['photos_taken' => $request->photos_taken, 'max_photos' => $request->max_photos];
        });
    }
}
