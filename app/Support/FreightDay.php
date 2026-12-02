<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Today as the depot knows it. The app's own clock is UTC, which for a
 * Melbourne depot is still yesterday until 11am, so anything that asks "which
 * manifests are today's" must use this and not today().
 */
final class FreightDay
{
    public static function today(): CarbonImmutable
    {
        return CarbonImmutable::now((string) config('freight.timezone'))->startOfDay();
    }
}
