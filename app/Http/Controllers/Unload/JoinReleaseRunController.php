<?php

namespace App\Http\Controllers\Unload;

use App\Actions\Unload\JoinReleaseRun;
use App\Http\Controllers\Controller;
use App\Models\ReleaseRun;
use App\Support\Unload\ReleaseRunBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JoinReleaseRunController extends Controller
{
    public function __invoke(
        Request $request,
        ReleaseRun $releaseRun,
        JoinReleaseRun $action,
        ReleaseRunBoard $board,
    ): JsonResponse {
        $action->handle($releaseRun, $request->user());

        return response()->json(['data' => $board->for($request->user())]);
    }
}
