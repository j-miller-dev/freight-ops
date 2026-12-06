<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Loading\SealBatches;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/** Hand the next seals in the box to each of the day's trailers that has none yet. */
class StoreSealBatchesController extends Controller
{
    public function __invoke(Request $request, SealBatches $batches): RedirectResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'start' => ['required', 'string', 'max:30'],
            'per_side' => ['required', 'integer', 'between:1,6'],
        ]);

        $manifests = Manifest::query()
            ->whereDate('service_date', $validated['date'])
            ->where('status', 'open')
            ->orderBy('departs_at')
            ->orderBy('manifest_number')
            ->get();

        try {
            $result = $batches->generate($manifests, $validated['start'], (int) $validated['per_side']);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['start' => $exception->getMessage()]);
        }

        return back()->with('status', "Gave seals to {$result['manifests']} trailers ({$result['seals']} seals). The next free seal is {$result['next']}.");
    }
}
