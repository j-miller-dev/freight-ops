<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\PrintHandlingUnitLabel;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class PrintHandlingUnitLabelController extends Controller
{
    public function __invoke(Request $request, HandlingUnit $handlingUnit, PrintHandlingUnitLabel $action): JsonResponse
    {
        $zpl = $action->handle($handlingUnit, $request->user(), Carbon::now());

        return response()->json(['data' => ['zpl' => $zpl]]);
    }
}
