<?php

namespace App\Http\Controllers\Unload;

use App\Http\Controllers\Controller;
use App\Models\ReleaseRun;
use App\Support\Unload\ReleaseRunBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LeaveReleaseRunController extends Controller
{
    public function __invoke(Request $request, ReleaseRun $releaseRun, ReleaseRunBoard $board): JsonResponse
    {
        $releaseRun->runners()
            ->where('user_id', $request->user()->getKey())
            ->whereNull('left_at')
            ->update(['left_at' => now()]);

        return response()->json(['data' => $board->for($request->user())]);
    }
}
