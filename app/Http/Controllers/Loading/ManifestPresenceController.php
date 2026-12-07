<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\ManifestPresence;
use App\Notifications\ManifestBroadcast;
use App\Support\Auth\SignedIn;
use App\Support\Loading\ManifestSegregation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Gate;

class ManifestPresenceController extends Controller
{
    /**
     * Heartbeat from an open manifest page: record that this person is here,
     * and answer with who else has been here recently. There is no websocket
     * service in production, so the page just asks again every few seconds.
     */
    public function __invoke(Request $request, Manifest $manifest, ManifestSegregation $segregation): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $me = SignedIn::user($request);
        $now = now();

        ManifestPresence::query()->upsert(
            [[
                'manifest_id' => $manifest->getKey(),
                'user_id' => $me->getKey(),
                'last_seen_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]],
            ['manifest_id', 'user_id'],
            ['last_seen_at', 'updated_at'],
        );

        $others = ManifestPresence::query()
            ->where('manifest_id', $manifest->getKey())
            ->where('user_id', '!=', $me->getKey())
            ->where('last_seen_at', '>=', $now->copy()->subSeconds(ManifestPresence::ACTIVE_FOR_SECONDS))
            ->with('user:id,name')
            ->orderBy('created_at')
            ->get();

        $loadedBy = ManifestItem::query()
            ->where('manifest_id', $manifest->getKey())
            ->whereIn('loaded_by', $others->pluck('user_id'))
            ->selectRaw('loaded_by, count(*) as loaded')
            ->groupBy('loaded_by')
            ->pluck('loaded', 'loaded_by');

        // Messages from the scaler or admin, delivered on the heartbeat so they
        // land on the trailer screen as a callout, then are marked read.
        $broadcasts = $me->unreadNotifications()
            ->where('type', ManifestBroadcast::class)
            ->where('data->manifest_id', $manifest->getKey())
            ->oldest()
            ->get()
            ->each(fn (DatabaseNotification $notification) => $notification->markAsRead())
            ->map(fn (DatabaseNotification $notification): array => [
                'id' => $notification->getKey(),
                'sender' => $notification->data['sender_name'],
                'message' => $notification->data['message'],
            ])
            ->values();

        return response()->json([
            'broadcasts' => $broadcasts,
            'data' => $others
                ->map(fn (ManifestPresence $presence): array => [
                    'id' => $presence->user_id,
                    'name' => $presence->user->name,
                    'loaded_count' => (int) ($loadedBy[$presence->user_id] ?? 0),
                ])
                ->values(),
            // Riding along on the heartbeat so other loaders hear when a
            // dangerous or food load lands on a unit, without another poll.
            'unit_notices' => $segregation->notable($manifest),
        ]);
    }
}
