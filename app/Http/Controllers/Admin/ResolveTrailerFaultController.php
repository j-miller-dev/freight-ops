<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\ResolveTrailerFault;
use App\Http\Controllers\Controller;
use App\Models\TrailerFault;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ResolveTrailerFaultController extends Controller
{
    public function __invoke(Request $request, TrailerFault $trailerFault, ResolveTrailerFault $action): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $fault = $action->handle($trailerFault, SignedIn::user($request));

        return response()->json([
            'data' => [
                'id' => $fault->getKey(),
                'resolved_at' => $fault->resolved_at?->toISOString(),
                'resolved_by' => SignedIn::user($request)->name,
            ],
        ]);
    }
}
