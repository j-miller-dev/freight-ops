<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\PrintHandlingUnitLabel;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class PrintHandlingUnitLabelController extends Controller
{
    public function __invoke(Request $request, HandlingUnit $handlingUnit, PrintHandlingUnitLabel $action): JsonResponse
    {
        $zpl = $action->handle($handlingUnit, SignedIn::user($request), Carbon::now());

        return response()->json(['data' => ['zpl' => $zpl]]);
    }
}
