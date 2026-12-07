<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Loading\ReopenManifest;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ReopenManifestController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, ReopenManifest $action): JsonResponse
    {
        Gate::authorize('close', $manifest);

        $reopened = $action->handle($manifest, SignedIn::user($request));

        return response()->json(['data' => ['status' => $reopened->status]]);
    }
}
