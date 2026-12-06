<?php

use App\Enums\MustTravelStatus;
use App\Support\MustTravel\MustTravelFacts;
use App\Support\MustTravel\MustTravelStatusResolver;

it('resolves one status from where the pieces are', function (MustTravelFacts $facts, MustTravelStatus $expected) {
    expect((new MustTravelStatusResolver)->resolve($facts))->toBe($expected);
})->with([
    'unknown connote' => [new MustTravelFacts(false), MustTravelStatus::NotFound],
    'every piece loaded' => [new MustTravelFacts(true, 3, loaded: 3), MustTravelStatus::Loaded],
    'part loaded, rest in bay' => [new MustTravelFacts(true, 5, loaded: 3, inBay: 2), MustTravelStatus::Ready],
    'a lost piece outranks the bay' => [new MustTravelFacts(true, 3, inBay: 2, notScanned: 1), MustTravelStatus::Missing],
    'seen, but not in the bay' => [new MustTravelFacts(true, 2, inBay: 1, elsewhere: 1), MustTravelStatus::Ready],
    'all somewhere else' => [new MustTravelFacts(true, 2, elsewhere: 2), MustTravelStatus::Elsewhere],
]);
