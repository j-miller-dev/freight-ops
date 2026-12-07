<?php

use App\Support\Admin\OperationsFilters;

it('reads one or several destinations and ignores anything that is not a code', function () {
    $filters = new OperationsFilters('MEL', 'syd, CBR,syd,,<b>', '2026-12-06', '2026-12-07');

    expect($filters->destinationCodes())->toBe(['SYD', 'CBR']);
});

it('has no destination codes when none are chosen', function () {
    expect((new OperationsFilters('MEL', '', '2026-12-06', '2026-12-07'))->destinationCodes())->toBe([]);
});
