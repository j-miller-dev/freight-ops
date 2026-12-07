<?php

namespace App\Http\Controllers\Loading;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\UnscannableFreightReported;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;

/**
 * Freight that cannot be scanned (a torn, wet or missing label, a damaged
 * barcode). The loader tells the scalers, supervisors and admins and is told
 * where to put it, since nobody can track a pallet nobody can scan.
 */
class ReportUnscannableFreightController extends Controller
{
    public const REASONS = [
        'label_damaged' => 'Label damaged or unreadable',
        'label_missing' => 'No label',
        'wont_scan' => 'Label is fine but will not scan',
        'other' => 'Something else',
    ];

    public const INSTRUCTION = 'Place it at the nearest hut and tell your supervisor.';

    public function __invoke(Request $request, Manifest $manifest): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'in:'.implode(',', array_keys(self::REASONS))],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->whereKeyNot(SignedIn::user($request)->getKey())
            ->get();

        Notification::send($recipients, new UnscannableFreightReported(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            reason: self::REASONS[$validated['reason']],
            description: $validated['description'] ?? null,
            reportedBy: SignedIn::user($request)->name,
        ));

        return response()->json(['data' => [
            'notified' => $recipients->count(),
            'instruction' => self::INSTRUCTION,
        ]], 201);
    }
}
