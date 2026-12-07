<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Models\Consignment;
use App\Models\MustTravel;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/** Takes a block of connote numbers copied straight out of a spreadsheet. */
class StoreMustTravelsController extends Controller
{
    private const MAX_CONNOTES = 200;

    public function __invoke(Request $request): JsonResponse
    {
        // Scalers, office staff (admin) and supervisors.
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'connotes' => ['required', 'string', 'max:10000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        // A copied column arrives newline separated; a typed list may use commas.
        $numbers = collect(preg_split('/[\s,;]+/', strtoupper($validated['connotes']), -1, PREG_SPLIT_NO_EMPTY) ?: [])
            ->unique()
            ->values();

        if ($numbers->isEmpty() || $numbers->count() > self::MAX_CONNOTES) {
            throw ValidationException::withMessages([
                'connotes' => 'Paste between 1 and '.self::MAX_CONNOTES.' connote numbers.',
            ]);
        }

        $known = Consignment::query()->whereIn('connote_number', $numbers)->pluck('connote_number')->flip();

        DB::transaction(function () use ($numbers, $validated, $request): void {
            foreach ($numbers as $number) {
                $mustTravel = MustTravel::query()->firstOrNew(['connote_number' => $number]);
                $mustTravel->added_by ??= SignedIn::user($request)->getKey();
                $mustTravel->note = $validated['note'] ?? $mustTravel->note;
                $mustTravel->save();
            }
        });

        return response()->json(['data' => [
            'added' => $numbers->count(),
            'not_found' => array_values($numbers->reject(fn (string $number): bool => $known->has($number))->all()),
        ]]);
    }
}
