<?php

namespace App\Actions\MustTravel;

use App\Enums\MustTravelStatus;
use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\MustTravelsRaised;
use App\Support\MustTravel\MustTravelBoard;

/**
 * One alert per scaler for the new must travels in their area. Loaded freight is
 * finished and unknown numbers have no destination, so neither is sent.
 */
class AlertScalersToMustTravels
{
    public function __construct(private readonly MustTravelBoard $board) {}

    /**
     * @param  list<string>  $connotes  only the ones added just now
     */
    public function handle(array $connotes, User $addedBy): void
    {
        if ($connotes === []) {
            return;
        }

        $outstanding = collect($this->board->rows(connotes: $connotes))->whereNotIn('status', [
            MustTravelStatus::Loaded->value,
            MustTravelStatus::SentWithoutScan->value,
            MustTravelStatus::NotFound->value,
        ]);

        $scalers = User::query()
            ->where('role', UserRole::Scaler->value)
            ->whereKeyNot($addedBy->getKey())
            ->get();

        foreach ($scalers as $scaler) {
            $area = $scaler->area_codes ?? [];
            $mine = $area === [] ? $outstanding : $outstanding->whereIn('destination_code', $area);

            if ($mine->isEmpty()) {
                continue;
            }

            $scaler->notify(new MustTravelsRaised(
                connotes: array_values($mine->map(fn (array $row): string => (string) $row['connote_number'])->all()),
                destinationCodes: array_values($mine->map(fn (array $row): string => (string) $row['destination_code'])->unique()->sort()->all()),
                missing: $mine->where('status', MustTravelStatus::Missing->value)->count(),
                addedBy: (string) $addedBy->name,
            ));
        }
    }
}
