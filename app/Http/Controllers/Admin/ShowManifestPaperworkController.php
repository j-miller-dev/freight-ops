<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\HandlingUnitPhoto;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\TrailerFault;
use App\Models\TrailerPhoto;
use App\Support\Loading\DgWeight;
use App\Support\Loading\ManifestPaperwork;
use App\Support\Loading\MovementSummary;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** The printable packet the office files: movement summary, DG schedule with quantities, and what was checked. */
class ShowManifestPaperworkController extends Controller
{
    public function __invoke(Manifest $manifest, MovementSummary $summary, ManifestPaperwork $paperwork, DgWeight $dgWeight): Response
    {
        Gate::authorize('viewOperationsBoard');

        $manifest->loadMissing('trailer');

        $photos = [];

        foreach (TrailerPhoto::query()
            ->where('manifest_id', $manifest->getKey())
            ->with('uploadedBy:id,name')
            ->orderBy('taken_at')
            ->orderBy('created_at')
            ->get() as $photo) {
            $photos[] = [
                'id' => $photo->getKey(),
                'section_label' => $photo->section?->label(),
                'taken_at' => ($photo->taken_at ?? $photo->created_at)?->toISOString(),
                'uploaded_by' => $photo->uploadedBy?->name,
                'source' => $photo->source,
                'url' => route('admin.manifests.photos.show', [$manifest, $photo]),
            ];
        }

        // Photos of damaged freight on this trailer and of trailer faults reported on it, filed with the pack.
        $damagePhotos = [];

        foreach (HandlingUnitPhoto::query()
            ->whereIn('handling_unit_id', ManifestItem::query()->where('manifest_id', $manifest->getKey())->select('handling_unit_id'))
            ->with('handlingUnit:id,barcode,consignment_id', 'handlingUnit.consignment:id,connote_number')
            ->orderBy('created_at')
            ->get() as $photo) {
            $damagePhotos[] = [
                'id' => $photo->getKey(),
                'label' => 'Freight '.($photo->handlingUnit?->consignment?->connote_number ?? $photo->handlingUnit?->barcode ?? ''),
                'taken_at' => ($photo->taken_at ?? $photo->created_at)?->toISOString(),
                'url' => route('admin.handling-unit-photos.show', $photo, false),
            ];
        }

        foreach (TrailerFault::query()
            ->where('manifest_id', $manifest->getKey())
            ->whereNotNull('photo_path')
            ->orderBy('created_at')
            ->get() as $fault) {
            $damagePhotos[] = [
                'id' => $fault->getKey(),
                'label' => 'Trailer fault: '.$fault->category->label(),
                'taken_at' => $fault->created_at?->toISOString(),
                'url' => route('admin.trailer-faults.photo', $fault, false),
            ];
        }

        return Inertia::render('admin/paperwork', [
            'damage_photos' => $damagePhotos,
            'summary' => $summary->for($manifest),
            'paperwork' => $paperwork->for($manifest),
            'dg_weight' => $dgWeight->for($manifest),
            'photos' => $photos,
            'driver' => [
                'name' => $manifest->driver_name,
                'phone' => $manifest->driver_phone,
                'dg_licence' => $manifest->driver_dg_licence,
            ],
        ]);
    }
}
