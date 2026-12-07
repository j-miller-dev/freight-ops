<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\SubmitLoadingChecklist;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\StoreLoadingChecklistRequest;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\LoadingChecklistFlagged;
use App\Support\Auth\SignedIn;
use App\Support\Loading\LoadingChecklistItems;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Notification;

class StoreLoadingChecklistController extends Controller
{
    public function __invoke(StoreLoadingChecklistRequest $request, Manifest $manifest, SubmitLoadingChecklist $action): JsonResponse
    {
        $exceptions = $request->exceptions();

        $checklist = $action->handle(
            manifest: $manifest,
            submittedBy: SignedIn::user($request),
            exceptions: $exceptions,
            driverPresent: (bool) $request->validated('driver_present'),
            strapperName: $request->validated('strapper_name'),
            loaderSignature: $request->validated('loader_signature'),
        );

        if ($exceptions !== []) {
            $recipients = User::query()
                ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
                ->whereKeyNot(SignedIn::user($request)->getKey())
                ->get();

            Notification::send($recipients, new LoadingChecklistFlagged(
                manifestId: $manifest->getKey(),
                manifestNumber: $manifest->manifest_number,
                exceptions: array_map(fn (array $exception): array => [
                    'key' => $exception['key'],
                    'label' => LoadingChecklistItems::labelFor($exception['key']) ?? $exception['key'],
                    'note' => $exception['note'],
                ], $exceptions),
                reportedBy: SignedIn::user($request)->name,
            ));
        }

        return response()->json([
            'data' => [
                'id' => $checklist->getKey(),
                'exceptions_count' => count($exceptions),
                'submitted_at' => $checklist->submitted_at->toISOString(),
            ],
        ], 201);
    }
}
