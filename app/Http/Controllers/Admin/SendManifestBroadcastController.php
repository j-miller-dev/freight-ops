<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\BroadcastManifestMessage;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SendManifestBroadcastController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, BroadcastManifestMessage $action): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $validated = $request->validate([
            'message' => ['required', 'string', 'max:200'],
        ]);

        $sent = $action->handle($manifest, SignedIn::user($request), trim($validated['message']));

        return response()->json(['data' => ['sent_to' => $sent]]);
    }
}
