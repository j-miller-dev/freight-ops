<?php

namespace App\Http\Controllers\Unload;

use App\Actions\Unload\CancelReleaseRun;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ReleaseRun;
use App\Support\Unload\ReleaseRunBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CancelReleaseRunController extends Controller
{
    public function __invoke(
        Request $request,
        ReleaseRun $releaseRun,
        CancelReleaseRun $action,
        ReleaseRunBoard $board,
    ): JsonResponse {
        abort_unless(in_array($request->user()->role, UserRole::trailerAlertRoles(), true), 403);

        $action->handle($releaseRun, $request->user());

        return response()->json(['data' => $board->for($request->user())]);
    }
}
