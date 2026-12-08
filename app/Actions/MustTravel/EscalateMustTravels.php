<?php

namespace App\Actions\MustTravel;

use App\Enums\MustTravelReason;
use App\Enums\MustTravelStatus;
use App\Enums\UserRole;
use App\Models\Depot;
use App\Models\MustTravel;
use App\Models\User;
use App\Notifications\MustTravelsAtRisk;
use App\Support\MustTravel\LastDepartures;
use App\Support\MustTravel\MustTravelBoard;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Notification;

/**
 * Tells the supervisor about must travels still not loaded close to the last
 * trailer. Once per departure time, so a trailer pushed back is a new deadline.
 */
class EscalateMustTravels
{
    public const HOURS_BEFORE = 2;

    public function __construct(
        private readonly MustTravelBoard $board,
        private readonly LastDepartures $departures,
    ) {}

    /**
     * @return int how many must travels were reported
     */
    public function handle(): int
    {
        $reported = 0;

        foreach ($this->departures->between(now(), now()->addHours(self::HOURS_BEFORE)) as $departure) {
            $departsAt = $departure['departs_at'];

            $rows = collect($this->board->rows([$departure['destination_id']]))
                ->whereNotIn('status', [
                    MustTravelStatus::Loaded->value,
                    MustTravelStatus::SentWithoutScan->value,
                    MustTravelStatus::NotFound->value,
                ])
                ->reject(fn (array $row): bool => MustTravelReason::tryFrom((string) ($row['reason']['value'] ?? ''))?->stopsEscalation() === true);

            $due = MustTravel::query()
                ->whereKey($rows->pluck('id'))
                ->where(fn ($query) => $query->whereNull('escalated_for')->orWhere('escalated_for', '!=', $departsAt))
                ->get();

            if ($due->isEmpty()) {
                continue;
            }

            $mine = $rows->whereIn('id', $due->modelKeys());

            Notification::send($this->supervisors(), new MustTravelsAtRisk(
                connotes: array_values($mine->map(fn (array $row): string => (string) $row['connote_number'])->all()),
                destinationCode: (string) Depot::query()->whereKey($departure['destination_id'])->value('code'),
                departsAt: $departsAt,
                missing: $mine->where('status', MustTravelStatus::Missing->value)->count(),
            ));

            MustTravel::query()->whereKey($due->modelKeys())->update([
                'escalated_at' => now(),
                'escalated_for' => $departsAt,
            ]);

            $reported += $due->count();
        }

        return $reported;
    }

    /**
     * Admins stand in where nobody has the supervisor role, so a warning is never lost.
     *
     * @return Collection<int, User>
     */
    private function supervisors(): Collection
    {
        $supervisors = User::query()->where('role', UserRole::Supervisor->value)->get();

        return $supervisors->isNotEmpty() ? $supervisors : User::query()->where('role', UserRole::Admin->value)->get();
    }
}
