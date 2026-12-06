<?php

namespace App\Support\Priority;

use App\Enums\CustomerFlagLevel;
use App\Models\CustomerFlag;

/**
 * Looks up the flag an admin gave a customer (the sender on the consignment) and
 * works out when its freight counts as overdue. A customer with no flag is standard.
 */
class CustomerFlags
{
    /**
     * @param  array<mixed>  $senders
     * @return array<string, CustomerFlag> keyed by the lowercase sender name
     */
    public function forSenders(array $senders): array
    {
        $names = array_values(array_unique(array_filter(array_map(
            fn (mixed $name): string => mb_strtolower(trim(is_string($name) ? $name : '')),
            $senders,
        ))));

        if ($names === []) {
            return [];
        }

        $found = [];

        foreach (CustomerFlag::query()->whereIn('sender_name', $names)->get() as $flag) {
            $found[mb_strtolower($flag->sender_name)] = $flag;
        }

        return $found;
    }

    public function levelOf(?CustomerFlag $flag): CustomerFlagLevel
    {
        return $flag->level ?? CustomerFlagLevel::Standard;
    }

    /** Minutes in the depot before freight for this customer is overdue. */
    public function overdueAfterMinutes(?CustomerFlag $flag): int
    {
        $level = $this->levelOf($flag);

        if ($flag?->overdue_after_hours !== null) {
            return $flag->overdue_after_hours * 60;
        }

        if ($level === CustomerFlagLevel::CanWait && $flag?->can_wait_days !== null) {
            return $flag->can_wait_days * 24 * 60;
        }

        return (int) config("freight.overdue_after_hours.{$level->value}", 24) * 60;
    }
}
