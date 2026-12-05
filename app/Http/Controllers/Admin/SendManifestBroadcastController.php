<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\BroadcastManifestMessage;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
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

        $sent = $action->handle($manifest, $request->user(), trim($validated['message']));

        return response()->json(['data' => ['sent_to' => $sent]]);
    }
}
