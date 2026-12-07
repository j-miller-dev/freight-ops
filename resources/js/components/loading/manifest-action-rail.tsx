import {
    Boxes,
    Camera,
    CircleCheck,
    ClipboardCheck,
    EllipsisVertical,
    ListChecks,
    ListOrdered,
    Lock,
    OctagonAlert,
    PackageMinus,
    Siren,
    Truck,
    TriangleAlert,
    Wrench,
} from 'lucide-react';
import ActionRail, { RailButton } from '@/components/loading/action-rail';
import type { ManifestSummary } from '@/types/loading';

export type Panel =
    | 'consignments'
    | 'mustTravel'
    | 'nextUp'
    | 'damage'
    | 'fault'
    | 'trailer'
    | 'map'
    | 'equipment'
    | 'photos'
    | 'checklist'
    | 'more'
    | 'finish'
    | 'close';

type Props = {
    summary: ManifestSummary;
    simpleMode: boolean;
    closed: boolean;
    scanOffActive: boolean;
    status: string;
    finished: boolean;
    canClose: boolean;
    trailerLabel: string;
    mustTravelsInBay: number;
    onOpen: (panel: Panel) => void;
    onToggleScanOff: () => void;
};

// The icon rail down the side of the loader's manifest screen: one button per
// thing the loader can do besides scanning. Each only asks the page to open a
// panel, so the page keeps owning what is open.
export default function ManifestActionRail({
    summary,
    simpleMode,
    closed,
    scanOffActive,
    status,
    finished,
    canClose,
    trailerLabel,
    mustTravelsInBay,
    onOpen,
    onToggleScanOff,
}: Props) {
    return (
        <ActionRail>
            {!simpleMode && (
                <RailButton
                    icon={ListChecks}
                    label="Consignments"
                    badge={`${summary.consignments_complete}/${summary.consignments_total}`}
                    onClick={() => onOpen('consignments')}
                />
            )}
            <RailButton
                icon={Siren}
                label="Must travel"
                tone={mustTravelsInBay > 0 ? 'danger' : 'default'}
                badge={mustTravelsInBay || undefined}
                onClick={() => onOpen('mustTravel')}
            />
            {!simpleMode && (
                <RailButton
                    icon={ListOrdered}
                    label="Next up"
                    onClick={() => onOpen('nextUp')}
                    disabled={closed}
                />
            )}
            <RailButton
                icon={PackageMinus}
                label={scanOffActive ? 'Done' : 'Scan off'}
                tone={scanOffActive ? 'danger' : 'default'}
                onClick={onToggleScanOff}
                disabled={closed}
            />
            <RailButton
                icon={OctagonAlert}
                label="Report damage"
                onClick={() => onOpen('damage')}
                disabled={closed}
            />
            <RailButton
                icon={Wrench}
                label="Trailer fault"
                onClick={() => onOpen('fault')}
            />
            {!simpleMode && (
                <RailButton
                    icon={Truck}
                    label={trailerLabel}
                    onClick={() => onOpen('trailer')}
                    disabled={closed}
                />
            )}
            <RailButton
                icon={TriangleAlert}
                label="DG map"
                badge={summary.dg_items.length || undefined}
                tone={
                    summary.segregation.issues.some(
                        (issue) => issue.status !== 'undecided',
                    )
                        ? 'danger'
                        : 'default'
                }
                onClick={() => onOpen('map')}
                disabled={summary.dg_items.length === 0}
            />
            {!simpleMode && (
                <RailButton
                    icon={Boxes}
                    label="Equipment"
                    onClick={() => onOpen('equipment')}
                    disabled={closed}
                />
            )}
            <RailButton
                icon={Camera}
                label="Photos"
                badge={summary.photos_count || undefined}
                onClick={() => onOpen('photos')}
            />
            <RailButton
                icon={ClipboardCheck}
                label="Checklist"
                tone={
                    summary.checklist_exceptions_count > 0
                        ? 'danger'
                        : 'default'
                }
                badge={summary.checklist_exceptions_count || undefined}
                onClick={() => onOpen('checklist')}
            />
            <RailButton
                icon={EllipsisVertical}
                label="More"
                onClick={() => onOpen('more')}
            />
            {status === 'open' && !finished && (
                <RailButton
                    icon={CircleCheck}
                    label="Finish"
                    tone="success"
                    onClick={() => onOpen('finish')}
                />
            )}
            {canClose && status === 'open' && (
                <RailButton
                    icon={Lock}
                    label="Close"
                    onClick={() => onOpen('close')}
                />
            )}
        </ActionRail>
    );
}
