<?php

namespace App\Actions\Loading;

use App\Enums\EventType;
use App\Exceptions\Loading\HandlingUnitNotDg;
use App\Models\HandlingUnit;
use App\Models\OperationalEvent;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Str;

/**
 * A scaler's "I've checked this pallet's dangerous-goods paperwork and
 * placarding" sign-off. One audited event per check; the latest one since a
 * pallet was placed on its current manifest is what counts as verified
 * (see ManifestSummary and CloseManifest), so re-verifying is harmless.
 */
class VerifyHandlingUnitDg
{
    public function handle(HandlingUnit $handlingUnit, User $verifier, CarbonInterface $occurredAt): void
    {
        if ($handlingUnit->dg_class === null) {
            throw new HandlingUnitNotDg($handlingUnit);
        }

        $event = new OperationalEvent;
        $event->client_event_id = (string) Str::uuid();
        $event->handling_unit_id = $handlingUnit->getKey();
        $event->actor_id = $verifier->getKey();
        $event->event_type = EventType::DgVerified;
        $event->occurred_at = $occurredAt;
        $event->received_at = $occurredAt;
        $event->metadata = [
            'dg_class' => $handlingUnit->dg_class,
            'un_number' => $handlingUnit->un_number,
        ];
        $event->save();
    }
}
