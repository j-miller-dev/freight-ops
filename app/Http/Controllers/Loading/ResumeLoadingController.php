<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\Depot;
use App\Models\Manifest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Where a loader goes straight after signing back in: the trailer they were on,
 * or, if that trailer has since closed, the list for the same place, so a
 * Sydney loader is always one tap from the next Sydney trailer.
 */
class ResumeLoadingController extends Controller
{
    private const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __invoke(Request $request): JsonResponse
    {
        $to = (string) $request->query('to', '');

        return response()->json(['data' => ['url' => $this->target($to)]]);
    }

    private function target(string $to): string
    {
        if (preg_match('#^/loading/manifests/('.self::UUID.')$#', $to, $match) === 1) {
            $manifest = Manifest::query()->whereKey($match[1])->first();

            if ($manifest === null) {
                return route('loading.index', absolute: false);
            }

            if ($manifest->status === 'open') {
                return route('loading.manifest', $manifest, false);
            }

            // Closed: the list for the place it was going, so the next trailer is right there.
            $destination = $manifest->destinations()
                ->orderByDesc('manifest_destinations.is_primary')
                ->first(['depots.id']);

            return $destination === null
                ? route('loading.index', absolute: false)
                : route('loading.depot', $destination->getKey(), false);
        }

        if (preg_match('#^/loading/depots/('.self::UUID.')$#', $to, $match) === 1) {
            $depot = Depot::query()->whereKey($match[1])->where('is_active', true)->first();

            return $depot === null
                ? route('loading.index', absolute: false)
                : route('loading.depot', $depot, false);
        }

        return route('loading.index', absolute: false);
    }
}
