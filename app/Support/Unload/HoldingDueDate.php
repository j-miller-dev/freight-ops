<?php

namespace App\Support\Unload;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * When held freight has to be gone by. A working day runs until the cut-off
 * hour the next morning, so 1am Friday still belongs to Thursday.
 *
 * | Held on (working day) | Due working day |
 * | --------------------- | --------------- |
 * | Monday                | Wednesday       |
 * | Tuesday               | Thursday        |
 * | Wednesday             | Friday          |
 * | Thursday              | Friday          |
 * | Friday, Sat, Sunday   | Monday          |
 *
 * A due day that is a public holiday moves to the next working day.
 */
final readonly class HoldingDueDate
{
    /**
     * @param  list<string>  $holidays  local dates as Y-m-d
     */
    public function __construct(
        private string $timezone,
        private int $dayEndsAtHour,
        private array $holidays = [],
    ) {}

    /**
     * The moment the due working day ends: the cut-off hour on the morning
     * after it, in the depot's timezone.
     */
    public function dueBy(CarbonInterface $heldAt): CarbonImmutable
    {
        // The working day it was held on: before the cut-off is still yesterday.
        $heldOn = CarbonImmutable::instance($heldAt)
            ->setTimezone($this->timezone)
            ->subHours($this->dayEndsAtHour)
            ->startOfDay();

        $daysToAdd = match (true) {
            $heldOn->dayOfWeekIso <= 3 => 2, // Mon to Wed
            $heldOn->dayOfWeekIso === 4 => 1, // Thu: Friday
            default => 8 - $heldOn->dayOfWeekIso, // Fri to Sun: Monday
        };

        $due = $heldOn->addDays($daysToAdd);

        while (! $this->isWorkingDay($due)) {
            $due = $due->addDay();
        }

        return $due->addDay()->setTime($this->dayEndsAtHour, 0);
    }

    private function isWorkingDay(CarbonImmutable $day): bool
    {
        return $day->isWeekday() && ! in_array($day->toDateString(), $this->holidays, true);
    }
}
