<?php

namespace App\Support\MustTravel;

/**
 * Where a consignment's pieces are right now. For a known consignment the four
 * counts add up to itemCount.
 */
final readonly class MustTravelFacts
{
    public function __construct(
        public bool $known,
        public int $itemCount = 0,
        public int $loaded = 0,
        public int $inBay = 0,
        public int $elsewhere = 0,
        public int $notScanned = 0,
        // Someone has said it left without being scanned.
        public bool $sentWithoutScan = false,
    ) {}
}
