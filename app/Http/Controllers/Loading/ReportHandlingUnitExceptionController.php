<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\ReportHandlingUnitException;
use App\Enums\DamageReason;
use App\Enums\ExceptionCategory;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\HandlingUnitExceptionReported;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;

class ReportHandlingUnitExceptionController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest, ReportHandlingUnitException $action): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $validated = $request->validate([
            'barcode' => ['required', 'string'],
            'category' => ['required', Rule::enum(ExceptionCategory::class)],
            'reason' => ['nullable', Rule::enum(DamageReason::class)],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $handlingUnit = HandlingUnit::query()
            ->where('barcode', $validated['barcode'])
            ->with('consignment')
            ->firstOrFail();

        $category = ExceptionCategory::from($validated['category']);
        $reason = isset($validated['reason']) ? DamageReason::from($validated['reason']) : null;
        $note = $validated['note'] ?? null;

        $handlingUnit = $action->handle(
            handlingUnit: $handlingUnit,
            reporter: SignedIn::user($request),
            category: $category,
            reason: $reason,
            note: $note,
            occurredAt: Carbon::now(),
        );

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->whereKeyNot(SignedIn::user($request)->getKey())
            ->get();

        Notification::send($recipients, new HandlingUnitExceptionReported(
            handlingUnitId: $handlingUnit->getKey(),
            barcode: $handlingUnit->barcode,
            connoteNumber: $handlingUnit->consignment->connote_number,
            category: $category,
            reason: $reason,
            note: $note,
            locationCode: $handlingUnit->currentLocation?->code,
            reportedBy: SignedIn::user($request)->name,
        ));

        return response()->json([
            'data' => [
                'handling_unit_id' => $handlingUnit->getKey(),
                'barcode' => $handlingUnit->barcode,
                'connote_number' => $handlingUnit->consignment->connote_number,
                'status' => $handlingUnit->current_status->value,
                'location_code' => $handlingUnit->currentLocation?->code,
            ],
        ], 201);
    }
}
