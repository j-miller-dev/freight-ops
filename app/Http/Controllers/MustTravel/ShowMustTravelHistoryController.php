<?php

namespace App\Http\Controllers\MustTravel;

use App\Http\Controllers\Controller;
use App\Models\MustTravel;
use App\Models\MustTravelUpdate;
use App\Models\OperationalEvent;
use App\Support\MustTravel\ScanDescription;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/** Every scan of every piece and every follow-up on one must travel, newest first. */
class ShowMustTravelHistoryController extends Controller
{
    private const LIMIT = 50;

    public function __invoke(MustTravel $mustTravel): JsonResponse
    {
        Gate::authorize('viewOperationsBoard');

        $scans = OperationalEvent::query()
            ->whereHas('handlingUnit.consignment', fn ($query) => $query->where('connote_number', $mustTravel->connote_number))
            ->with(['actor:id,name', 'handlingUnit:id,piece_number'])
            ->latest('occurred_at')
            ->limit(self::LIMIT)
            ->get()
            ->map(function (OperationalEvent $event): array {
                $scan = ScanDescription::from($event);

                return [
                    'id' => (string) $event->getKey(),
                    'title' => trim('Piece '.$event->handlingUnit?->getAttribute('piece_number').' · '.$scan['action'].' '.$scan['where']),
                    'body' => null,
                    'by' => $scan['by'],
                    'at' => $scan['at'],
                ];
            });

        $updates = $mustTravel->updates()->with('user:id,name')->latest()->limit(self::LIMIT)->get()
            ->map(fn (MustTravelUpdate $update): array => [
                'id' => (string) $update->getKey(),
                'title' => $update->reason === null ? $update->kind->label() : $update->kind->label().': '.$update->reason->label(),
                'body' => $update->body,
                'by' => (string) $update->user->name,
                'at' => (string) $update->created_at->toISOString(),
            ]);

        return response()->json(['data' => $scans->toBase()->merge($updates->toBase())->sortByDesc('at')->take(self::LIMIT)->values()->all()]);
    }
}
