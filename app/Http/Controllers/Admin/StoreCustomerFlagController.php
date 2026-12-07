<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CustomerFlagLevel;
use App\Http\Controllers\Controller;
use App\Models\CustomerFlag;
use App\Support\Auth\SignedIn;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Add or change a customer's flag. The customer is matched by name, so setting one again replaces it. */
class StoreCustomerFlagController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        Gate::authorize('manageCustomerFlags');

        $validated = $request->validate([
            'sender_name' => ['required', 'string', 'max:255'],
            'level' => ['required', Rule::enum(CustomerFlagLevel::class)],
            'can_wait_days' => ['nullable', 'integer', 'between:1,14'],
            'overdue_after_hours' => ['nullable', 'integer', 'between:1,336'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $name = trim($validated['sender_name']);
        $level = CustomerFlagLevel::from($validated['level']);

        $flag = CustomerFlag::query()->whereRaw('lower(sender_name) = ?', [mb_strtolower($name)])->first() ?? new CustomerFlag;
        $flag->sender_name = $name;
        $flag->level = $level;
        $flag->can_wait_days = $level === CustomerFlagLevel::CanWait ? ($validated['can_wait_days'] ?? 2) : null;
        $flag->overdue_after_hours = $validated['overdue_after_hours'] ?? null;
        $flag->note = isset($validated['note']) && trim($validated['note']) !== '' ? trim($validated['note']) : null;
        $flag->updated_by = SignedIn::user($request)->getKey();
        $flag->save();

        return back()->with('status', "{$name} is now {$level->label()}.");
    }
}
