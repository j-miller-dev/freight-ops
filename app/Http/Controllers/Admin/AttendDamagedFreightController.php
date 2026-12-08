<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Admin\AttendDamagedFreight;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AttendDamagedFreightController extends Controller
{
    public function __invoke(Request $request, HandlingUnit $handlingUnit, AttendDamagedFreight $action): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $action->handle($handlingUnit, SignedIn::user($request));

        return response()->json(['data' => ['id' => $handlingUnit->getKey()]]);
    }
}
