<?php

namespace App\Support\MustTravel;

use App\Enums\MustTravelStatus;

/**
 * The one status a must travel shows. A consignment's pieces can be in several
 * places at once, so the order of the checks decides what gets someone's
 * attention: a piece nobody can find outranks pieces waiting in the bay, so the
 * search starts while there are still trailers left tonight.
 */
final class MustTravelStatusResolver
{
    public function resolve(MustTravelFacts $facts): MustTravelStatus
    {
        return match (true) {
            ! $facts->known => MustTravelStatus::NotFound,
            // 3 of 5 on a trailer is still outstanding.
            $facts->loaded >= $facts->itemCount => MustTravelStatus::Loaded,
            $facts->sentWithoutScan => MustTravelStatus::SentWithoutScan,
            $facts->notScanned > 0 => MustTravelStatus::Missing,
            $facts->inBay > 0 => MustTravelStatus::Ready,
            default => MustTravelStatus::Elsewhere,
        };
    }
}
