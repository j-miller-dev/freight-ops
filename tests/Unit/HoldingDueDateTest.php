<?php

use App\Support\Unload\HoldingDueDate;
use Carbon\CarbonImmutable;

/** @param  list<string>  $holidays */
function dueBy(string $heldAt, array $holidays = [], string $heldIn = 'Australia/Melbourne'): string
{
    return (new HoldingDueDate('Australia/Melbourne', 4, $holidays))
        ->dueBy(CarbonImmutable::parse($heldAt, $heldIn))
        ->setTimezone('Australia/Melbourne')
        ->format('D j M H:i');
}

// Week used below: Monday 30 November to Monday 7 December 2026.
it('works out when held freight is due', function (string $heldAt, string $due) {
    expect(dueBy($heldAt))->toBe($due);
})->with([
    'Monday' => ['2026-11-30 10:00', 'Thu 3 Dec 04:00'],
    'Tuesday' => ['2026-12-01 10:00', 'Fri 4 Dec 04:00'],
    'Wednesday' => ['2026-12-02 10:00', 'Sat 5 Dec 04:00'],
    'Thursday' => ['2026-12-03 10:00', 'Sat 5 Dec 04:00'],
    '1am Friday is still Thursday' => ['2026-12-04 01:00', 'Sat 5 Dec 04:00'],
    '4am Friday is Friday' => ['2026-12-04 04:00', 'Tue 8 Dec 04:00'],
    'Saturday' => ['2026-12-05 10:00', 'Tue 8 Dec 04:00'],
    'Sunday night' => ['2026-12-07 03:00', 'Tue 8 Dec 04:00'],
]);

it('moves a due day that is a public holiday to the next working day', function () {
    expect(dueBy('2026-12-04 10:00', ['2026-12-07']))->toBe('Wed 9 Dec 04:00')
        ->and(dueBy('2026-12-02 10:00', ['2026-12-04']))->toBe('Tue 8 Dec 04:00');
});

it('uses depot time when the held time is stored in UTC', function () {
    // 14:00 UTC on Thursday is 1am Friday in Melbourne.
    expect(dueBy('2026-12-03 14:00', heldIn: 'UTC'))->toBe('Sat 5 Dec 04:00');
});
