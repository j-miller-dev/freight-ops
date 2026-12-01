<?php

namespace App\Http\Controllers\Unload;

use App\Http\Controllers\Controller;
use App\Support\Unload\ReleaseRunBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ListReleaseRunsController extends Controller
{
    public function __invoke(Request $request, ReleaseRunBoard $board): JsonResponse
    {
        return response()->json(['data' => $board->for($request->user())]);
    }
}
