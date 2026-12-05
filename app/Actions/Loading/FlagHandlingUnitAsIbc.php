<?php

namespace App\Actions\Loading;

use App\Enums\UserRole;
use App\Exceptions\Loading\HandlingUnitNotOnManifest;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Notifications\IbcNeedsEipSticker;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * A loader marks a pallet on the trailer as a bulk IBC, so a scaler knows a
 * large EIP sticker has to be written up for it. Flagging again changes
 * nothing and tells nobody twice.
 */
class FlagHandlingUnitAsIbc
{
    /**
     * @return bool true when this call flagged it, false when it already was
     */
    public function handle(Manifest $manifest, HandlingUnit $handlingUnit, User $loader): bool
    {
        $newlyFlagged = DB::transaction(function () use ($manifest, $handlingUnit, $loader): bool {
            $locked = HandlingUnit::query()->lockForUpdate()->whereKey($handlingUnit->getKey())->firstOrFail();

            $assignment = ManifestItem::query()->where('handling_unit_id', $locked->getKey())->first();

            if ($assignment === null || $assignment->manifest_id !== $manifest->getKey()) {
                throw new HandlingUnitNotOnManifest($locked, $manifest, $assignment?->manifest);
            }

            if ($locked->ibc_flagged_at !== null) {
                return false;
            }

            $locked->ibc_flagged_at = now();
            $locked->ibc_flagged_by = $loader->getKey();
            $locked->save();

            return true;
        });

        if (! $newlyFlagged) {
            return false;
        }

        $handlingUnit->loadMissing('consignment');

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->whereKeyNot($loader->getKey())
            ->get();

        Notification::send($recipients, new IbcNeedsEipSticker(
            handlingUnitId: $handlingUnit->getKey(),
            barcode: $handlingUnit->barcode,
            connoteNumber: $handlingUnit->consignment->connote_number,
            senderName: $handlingUnit->consignment->sender_name,
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            flaggedBy: $loader->name,
            dgClass: $handlingUnit->dg_class,
            unNumber: $handlingUnit->un_number,
            properShippingName: $handlingUnit->proper_shipping_name,
        ));

        return true;
    }
}
