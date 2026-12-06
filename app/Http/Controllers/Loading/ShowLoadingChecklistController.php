<?php

namespace App\Http\Controllers\Loading;

use App\Http\Controllers\Controller;
use App\Models\LoadingChecklist;
use App\Models\Manifest;
use App\Support\Loading\LoadingChecklistItems;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ShowLoadingChecklistController extends Controller
{
    public function __invoke(Manifest $manifest): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $checklist = LoadingChecklist::query()->where('manifest_id', $manifest->getKey())->first();

        return response()->json([
            'data' => [
                'groups' => LoadingChecklistItems::groups(),
                'checklist' => $checklist === null ? null : [
                    'exceptions' => array_map(fn (array $exception): array => [
                        'key' => $exception['key'],
                        'label' => LoadingChecklistItems::labelFor($exception['key']) ?? $exception['key'],
                        'note' => $exception['note'],
                    ], $checklist->exceptions),
                    'driver_present' => $checklist->driver_present,
                    'strapper_name' => $checklist->strapper_name,
                    'loader_name' => $checklist->loader_name,
                    'submitted_at' => $checklist->submitted_at->toISOString(),
                ],
            ],
        ]);
    }
}
