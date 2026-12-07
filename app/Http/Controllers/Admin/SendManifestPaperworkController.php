<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\SendManifestPaperwork;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Support\Auth\SignedIn;
use App\Support\Loading\ManifestPaperwork;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SendManifestPaperworkController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, SendManifestPaperwork $action, ManifestPaperwork $paperwork): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        if ($manifest->status !== 'closed') {
            return response()->json(['error' => [
                'code' => 'manifest_not_closed',
                'message' => "Close manifest {$manifest->manifest_number} before sending its paperwork to the office.",
            ]], 409);
        }

        $action->handle($manifest, SignedIn::user($request));

        return response()->json(['data' => $paperwork->for($manifest->refresh())]);
    }
}
