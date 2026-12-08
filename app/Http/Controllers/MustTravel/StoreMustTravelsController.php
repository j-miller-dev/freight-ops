<?php

namespace App\Http\Controllers\MustTravel;

use App\Actions\MustTravel\AlertScalersToMustTravels;
use App\Http\Controllers\Controller;
use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\MustTravel;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/** Takes connote numbers pasted from a spreadsheet, or one scanned pallet label. */
class StoreMustTravelsController extends Controller
{
    private const MAX_CONNOTES = 200;

    public function __invoke(Request $request, AlertScalersToMustTravels $alert): JsonResponse
    {
        // Scalers, office staff (admin) and supervisors.
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'connotes' => ['required', 'string', 'max:10000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        // A copied column arrives newline separated; a typed list may use commas.
        $entered = collect(preg_split('/[\s,;]+/', $validated['connotes'], -1, PREG_SPLIT_NO_EMPTY) ?: []);

        // A scaler standing at the freight scans its label, which stands for its connote.
        $scanned = HandlingUnit::query()
            ->whereIn('barcode', $entered)
            ->with('consignment:id,connote_number')
            ->get(['barcode', 'consignment_id'])
            ->mapWithKeys(fn (HandlingUnit $unit): array => [strtoupper($unit->barcode) => $unit->consignment->connote_number]);

        $numbers = $entered
            ->map(fn (string $value): string => strtoupper((string) $scanned->get(strtoupper($value), $value)))
            ->unique()
            ->values();

        if ($numbers->isEmpty() || $numbers->count() > self::MAX_CONNOTES) {
            throw ValidationException::withMessages([
                'connotes' => 'Paste between 1 and '.self::MAX_CONNOTES.' connote numbers.',
            ]);
        }

        $known = Consignment::query()->whereIn('connote_number', $numbers)->pluck('connote_number')->flip();

        $user = SignedIn::user($request);

        $new = DB::transaction(function () use ($numbers, $validated, $user): array {
            $new = [];

            foreach ($numbers as $number) {
                $mustTravel = MustTravel::query()->firstOrNew(['connote_number' => $number]);
                $mustTravel->added_by ??= $user->getKey();
                $mustTravel->note = $validated['note'] ?? $mustTravel->note;
                $mustTravel->save();

                if ($mustTravel->wasRecentlyCreated) {
                    $new[] = $mustTravel->connote_number;
                }
            }

            return $new;
        });

        $alert->handle($new, $user);

        return response()->json(['data' => [
            'added' => $numbers->count(),
            'not_found' => array_values($numbers->reject(fn (string $number): bool => $known->has($number))->all()),
        ]]);
    }
}
