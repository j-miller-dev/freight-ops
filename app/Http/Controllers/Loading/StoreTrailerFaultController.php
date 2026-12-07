<?php

namespace App\Http\Controllers\Loading;

use App\Actions\Loading\ReportTrailerFault;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Loading\StoreTrailerFaultRequest;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\TrailerFaultReported;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Notification;

class StoreTrailerFaultController extends Controller
{
    public function __invoke(StoreTrailerFaultRequest $request, Manifest $manifest, ReportTrailerFault $action): JsonResponse
    {
        $category = $request->category();

        $fault = $action->handle(
            manifest: $manifest,
            reportedBy: SignedIn::user($request),
            category: $category,
            note: $request->validated('note'),
            photo: $request->file('photo'),
        );

        $recipients = User::query()
            ->whereIn('role', array_map(fn (UserRole $role): string => $role->value, UserRole::trailerAlertRoles()))
            ->whereKeyNot(SignedIn::user($request)->getKey())
            ->get();

        Notification::send($recipients, new TrailerFaultReported(
            faultId: $fault->getKey(),
            trailerLabel: $fault->trailer_label,
            manifestNumber: $manifest->manifest_number,
            category: $category,
            note: $fault->note,
            reportedBy: SignedIn::user($request)->name,
        ));

        return response()->json([
            'data' => [
                'id' => $fault->getKey(),
                'category' => $category->value,
                'category_label' => $category->label(),
                'note' => $fault->note,
                'trailer_label' => $fault->trailer_label,
                'created_at' => $fault->created_at?->toISOString(),
            ],
        ], 201);
    }
}
