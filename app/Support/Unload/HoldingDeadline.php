<?php

namespace App\Support\Unload;

use App\Models\HoldingRule;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * How long a held pallet may sit: the working-week due day, or sooner if its
 * sender's own rule allows less.
 */
class HoldingDeadline
{
    public function __construct(private readonly HoldingDueDate $dueDate) {}

    /** The moment by which the pallet must have left holding. */
    public function dueAt(CarbonInterface $heldSince, ?HoldingRule $rule): CarbonImmutable
    {
        $due = $this->dueDate->dueBy($heldSince);

        if ($rule === null) {
            return $due;
        }

        $ruleLimit = CarbonImmutable::instance($heldSince)->addDays($rule->max_hold_days);

        return $ruleLimit->lt($due) ? $ruleLimit : $due;
    }

    /** From when it should be on a run list: the start of its due day, or the sender's limit. */
    public function releaseFrom(CarbonInterface $heldSince, ?HoldingRule $rule): CarbonImmutable
    {
        $dayStart = $this->dueDate->dueBy($heldSince)->subDay();

        if ($rule === null) {
            return $dayStart;
        }

        $ruleLimit = CarbonImmutable::instance($heldSince)->addDays($rule->max_hold_days);

        return $ruleLimit->lt($dayStart) ? $ruleLimit : $dayStart;
    }
}
