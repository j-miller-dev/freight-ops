<?php

namespace App\Http\Controllers;

use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = SignedIn::user($request);

        // Rows left by the retired holding lanes have nothing to show.
        $retired = [
            'App\\Notifications\\HoldingLaneOverdue',
            'App\\Notifications\\HoldingLanesFull',
            'App\\Notifications\\ReleaseRunLate',
        ];

        return response()->json([
            'data' => $user->notifications()->whereNotIn('type', $retired)->latest()->limit(15)->get()
                ->map(fn ($notification): array => [
                    'id' => $notification->id,
                    'type' => $notification->type,
                    'data' => $notification->data,
                    'read' => $notification->read_at !== null,
                    'created_at' => $notification->created_at?->toISOString(),
                ])->all(),
            'unread_count' => $user->unreadNotifications()->whereNotIn('type', $retired)->count(),
        ]);
    }

    public function read(Request $request, string $notification): JsonResponse
    {
        SignedIn::user($request)->notifications()->whereKey($notification)->firstOrFail()->markAsRead();

        return response()->json(['unread_count' => SignedIn::user($request)->unreadNotifications()->count()]);
    }

    public function readAll(Request $request): JsonResponse
    {
        SignedIn::user($request)->unreadNotifications->markAsRead();

        return response()->json(['unread_count' => 0]);
    }
}
