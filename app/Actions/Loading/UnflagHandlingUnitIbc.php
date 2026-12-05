<?php

namespace App\Actions\Loading;

use App\Exceptions\Loading\HandlingUnitNotOnManifest;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Notifications\IbcNeedsEipSticker;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;

/**
 * A loader tapped "This is an IBC" by mistake. Clears the flag and takes the
 * still-unread alerts back off the scalers' bells, so nobody writes up an EIP
 * sticker for a pallet that does not need one. Alerts a scaler has already
 * opened are left alone: that history is true.
 */
class UnflagHandlingUnitIbc
{
    /**
     * @return bool true when this call cleared the flag, false when it was not set
     */
    public function handle(Manifest $manifest, HandlingUnit $handlingUnit): bool
    {
        $cleared = DB::transaction(function () use ($manifest, $handlingUnit): bool {
            $locked = HandlingUnit::query()->lockForUpdate()->whereKey($handlingUnit->getKey())->firstOrFail();

            $assignment = ManifestItem::query()->where('handling_unit_id', $locked->getKey())->first();

            if ($assignment === null || $assignment->manifest_id !== $manifest->getKey()) {
                throw new HandlingUnitNotOnManifest($locked, $manifest, $assignment?->manifest);
            }

            if ($locked->ibc_flagged_at === null) {
                return false;
            }

            $locked->ibc_flagged_at = null;
            $locked->ibc_flagged_by = null;
            $locked->save();

            return true;
        });

        if (! $cleared) {
            return false;
        }

        DatabaseNotification::query()
            ->where('type', IbcNeedsEipSticker::class)
            ->whereNull('read_at')
            ->get()
            ->filter(fn (DatabaseNotification $notification): bool => ($notification->data['handling_unit_id'] ?? null) === $handlingUnit->getKey())
            ->each(fn (DatabaseNotification $notification) => $notification->delete());

        return true;
    }
}
