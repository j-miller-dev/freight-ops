<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Which destinations I look after, so alerts reach the right people. */
class UpdateMyAreaController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'codes' => ['present', 'array', 'max:50'],
            'codes.*' => ['string', 'regex:/^[A-Z0-9]{1,10}$/'],
        ]);

        /** @var list<string> $codes */
        $codes = array_values(array_unique($validated['codes']));

        $user = SignedIn::user($request);
        $user->area_codes = $codes;
        $user->save();

        return response()->json(['data' => ['codes' => $codes]]);
    }
}
