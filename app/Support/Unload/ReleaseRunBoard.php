<?php

namespace App\Support\Unload;

use App\Enums\ReleaseRunStatus;
use App\Enums\UserRole;
use App\Models\ReleaseRun;
use App\Models\ReleaseRunItem;
use App\Models\ReleaseRunRunner;
use App\Models\User;
use Carbon\CarbonImmutable;

/**
 * The open runs as a runner sees them, soonest deadline first, and who holds
 * the floor's places.
 */
class ReleaseRunBoard
{
    /**
     * @return array{runs: list<array<string, mixed>>, places: array{max: int, taken: int, names: list<string>}, can_cancel: bool}
     */
    public function for(User $viewer): array
    {
        $runs = ReleaseRun::query()
            ->where('status', ReleaseRunStatus::Open)
            ->with([
                'destinationDepot',
                'items.handlingUnit.currentLocation',
                'runners' => fn ($query) => $query->holdingAPlace()->with('user'),
            ])
            ->get()
            ->sortBy(fn (ReleaseRun $run): int => $run->due_at?->getTimestamp() ?? PHP_INT_MAX)
            ->values();

        $names = $runs
            ->flatMap(fn (ReleaseRun $run) => $run->runners)
            ->unique('user_id')
            ->map(fn (ReleaseRunRunner $row): string => $row->user->name)
            ->values()
            ->all();

        return [
            'can_cancel' => in_array($viewer->role, UserRole::trailerAlertRoles(), true),
            'runs' => array_values($runs->map(function (ReleaseRun $run) use ($viewer): array {
                $waiting = $run->items->filter(fn (ReleaseRunItem $item): bool => $item->moved_at === null);

                return [
                    'id' => $run->getKey(),
                    'destination_code' => $run->destinationDepot->code,
                    'remaining' => $waiting->count(),
                    'total' => $run->items->count(),
                    'lanes' => $waiting
                        ->map(fn (ReleaseRunItem $item): ?string => $item->handlingUnit->currentLocation?->code)
                        ->filter()->unique()->sort()->values()->all(),
                    'due' => $this->due($run->due_at),
                    'runners' => $run->runners->map(fn (ReleaseRunRunner $row): string => $row->user->name)->values()->all(),
                    'joined' => $run->runners->contains('user_id', $viewer->getKey()),
                ];
            })->all()),
            'places' => [
                'max' => (int) config('freight.max_release_runners'),
                'taken' => count($names),
                'names' => array_values($names),
            ],
        ];
    }

    /**
     * Names the working day, not the cut-off moment: a 4am Tuesday deadline is
     * "Monday" to the person on the floor.
     *
     * @return array{label: string, urgent: bool}|null
     */
    private function due(?CarbonImmutable $dueAt): ?array
    {
        if ($dueAt === null) {
            return null;
        }

        $timezone = (string) config('freight.timezone');
        $cutOff = (int) config('freight.day_ends_at_hour');
        $workingDay = fn (CarbonImmutable $at): CarbonImmutable => $at->setTimezone($timezone)->subHours($cutOff)->startOfDay();

        $dueDay = $workingDay($dueAt->subSecond());
        $today = $workingDay(CarbonImmutable::now());

        return match (true) {
            $dueAt->isPast() => ['label' => 'Overdue', 'urgent' => true],
            $dueDay->equalTo($today) => [
                'label' => $dueDay->isMonday() ? 'Must leave today' : 'Due today',
                'urgent' => true,
            ],
            default => ['label' => 'Due '.$dueDay->format('l'), 'urgent' => false],
        };
    }
}
