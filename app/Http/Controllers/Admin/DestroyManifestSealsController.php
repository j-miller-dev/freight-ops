<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

/** Take a trailer's seals back, so the next run can hand them out again. */
class DestroyManifestSealsController extends Controller
{
    public function __invoke(Manifest $manifest): RedirectResponse
    {
        Gate::authorize('viewOperationsBoard');

        $manifest->seals()->delete();

        return back();
    }
}
