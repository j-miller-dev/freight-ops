<?php

namespace App\Support\Loading;

use App\Models\Manifest;

/**
 * What the office is about to be sent for a trailer, and whether each piece
 * is actually in order: the scaler checks this list, then dispatches. Nothing
 * here blocks sending (a scaler can send an incomplete pack and say so), it
 * just stops anyone sending it without knowing.
 */
class ManifestPaperwork
{
    public function __construct(
        private readonly DgVerificationCount $dgVerification,
        private readonly DgWeight $dgWeight,
        private readonly LoadingChecklistStatus $checklist,
        private readonly TrailerPhotoCount $photos,
    ) {}

    /**
     * @return array{
     *     closed: bool,
     *     ready: bool,
     *     documents: list<array{key: string, label: string, ready: bool, optional: bool, detail: string, href?: string}>,
     *     sent: array{at: string|null, by: string|null}|null
     * }
     */
    public function for(Manifest $manifest): array
    {
        $manifest->loadMissing('paperworkSentBy');

        $checklist = $this->checklist->for($manifest);
        $dg = $this->dgVerification->for($manifest);
        $dgWeight = $this->dgWeight->for($manifest);
        $photoCount = $this->photos->for($manifest);

        $documents = [
            [
                'key' => 'movement_summary',
                'label' => 'Linehaul movement summary',
                'ready' => true,
                'optional' => false,
                'detail' => 'Equipment, rego, times and pallet count',
                'href' => route('loading.manifest.movement-summary', $manifest, false),
            ],
            [
                'key' => 'load_restraint',
                'label' => 'Load restraint checklist',
                'ready' => $checklist['submitted'],
                'optional' => false,
                'detail' => $checklist['submitted']
                    ? ($checklist['exceptions_count'] > 0 ? "Signed off with {$checklist['exceptions_count']} flagged" : 'Signed off, all clear')
                    : 'Not signed off yet',
            ],
        ];

        if ($dg['total'] > 0) {
            $quantityMissing = $dgWeight['undeclared'] > 0;
            $verified = $dg['verified'] >= $dg['total'];

            // Made when the scaler officially closes the manifest, so it matches what actually left.
            $documents[] = [
                'key' => 'dg_map',
                'label' => 'Dangerous goods map of the trailer',
                'ready' => $manifest->status === 'closed',
                'optional' => false,
                'detail' => $manifest->status === 'closed'
                    ? 'Where every dangerous goods pallet sits'
                    : 'Made when the manifest is closed',
                'href' => route('loading.manifest.dg-map', $manifest, false),
            ];

            $documents[] = [
                'key' => 'dg_paperwork',
                'label' => 'Dangerous goods schedule',
                'ready' => $verified && ! $quantityMissing,
                'optional' => false,
                'detail' => "{$dg['verified']} of {$dg['total']} pallets verified"
                    .($quantityMissing ? ", {$dgWeight['undeclared']} without a quantity" : ''),
            ];
        }

        // Photos are never required to send. They show a green tick once added
        // to the pack, and a quiet "none yet" until then.
        $documents[] = [
            'key' => 'trailer_photos',
            'label' => 'Trailer photos',
            'ready' => $photoCount > 0,
            'optional' => true,
            'detail' => $photoCount > 0
                ? "{$photoCount} ".($photoCount === 1 ? 'photo' : 'photos').' added to the pack'
                : 'None added yet',
        ];

        $ready = true;

        foreach ($documents as $document) {
            $ready = $ready && ($document['ready'] || $document['optional']);
        }

        return [
            'closed' => $manifest->status === 'closed',
            'ready' => $ready,
            'documents' => $documents,
            'sent' => $manifest->paperwork_sent_at === null ? null : [
                'at' => $manifest->paperwork_sent_at->toISOString(),
                'by' => $manifest->paperworkSentBy?->name,
            ],
        ];
    }
}
