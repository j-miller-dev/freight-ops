<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CustomerFlag;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

/** Take a flag off: the customer goes back to standard. */
class DestroyCustomerFlagController extends Controller
{
    public function __invoke(CustomerFlag $customerFlag): RedirectResponse
    {
        Gate::authorize('manageCustomerFlags');

        $customerFlag->delete();

        return back();
    }
}
