<?php

namespace App\Actions\Loading;

use App\Enums\EventType;
use App\Models\HandlingUnit;
use App\Models\OperationalEvent;
use App\Models\User;
use App\Support\Loading\HandlingUnitLabelZpl;
use Carbon\CarbonInterface;
use Illuminate\Support\Str;

/**
 * Builds a replacement label for a pallet and records who reprinted it and
 * when, so it shows up in the pallet's event trace alongside everything else
 * that's happened to it.
 */
class PrintHandlingUnitLabel
{
    public function __construct(private readonly HandlingUnitLabelZpl $zpl) {}

    public function handle(HandlingUnit $handlingUnit, User $reprintedBy, CarbonInterface $occurredAt): string
    {
        $zpl = $this->zpl->build($handlingUnit, $reprintedBy, $occurredAt);

        $event = new OperationalEvent;
        $event->client_event_id = (string) Str::uuid();
        $event->handling_unit_id = $handlingUnit->getKey();
        $event->actor_id = $reprintedBy->getKey();
        $event->event_type = EventType::LabelReprinted;
        $event->occurred_at = $occurredAt;
        $event->received_at = $occurredAt;
        $event->metadata = ['barcode' => $handlingUnit->barcode];
        $event->save();

        return $zpl;
    }
}
