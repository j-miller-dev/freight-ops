<?php

namespace App\Http\Controllers\MustTravel;

use App\Enums\MustTravelReason;
use App\Enums\MustTravelUpdateKind;
use App\Http\Controllers\Controller;
use App\Models\MustTravel;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** "I'm looking", a note, or why it did not go, so nobody chases the same freight twice. */
class StoreMustTravelUpdateController extends Controller
{
    public function __invoke(Request $request, MustTravel $mustTravel): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'kind' => ['required', Rule::enum(MustTravelUpdateKind::class)],
            'body' => ['nullable', 'required_if:kind,'.MustTravelUpdateKind::Note->value, 'string', 'max:255'],
            'reason' => ['nullable', 'required_if:kind,'.MustTravelUpdateKind::Reason->value, Rule::enum(MustTravelReason::class)],
        ]);

        $mustTravel->updates()->create([
            'user_id' => SignedIn::user($request)->getKey(),
            'kind' => $validated['kind'],
            'body' => $validated['body'] ?? null,
            'reason' => $validated['kind'] === MustTravelUpdateKind::Reason->value ? $validated['reason'] : null,
        ]);

        return response()->json(['data' => ['saved' => true]], 201);
    }
}
