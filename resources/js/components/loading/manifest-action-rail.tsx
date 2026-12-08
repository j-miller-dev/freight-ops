import {
    CircleCheck,
    ClipboardCheck,
    EllipsisVertical,
    Lock,
    MessageSquare,
    PackageMinus,
    Siren,
    TriangleAlert,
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
    | 'message'
    | 'more'
    | 'finish'
    | 'close';

type Props = {
    summary: ManifestSummary;
    closed: boolean;
    scanOffActive: boolean;
    status: string;
    finished: boolean;
    canClose: boolean;
    mustTravelsInBay: number;
    onOpen: (panel: Panel) => void;
    onToggleScanOff: () => void;
};

// The icon rail down the side of the loader's manifest screen: only what is used
// all the time. Everything else is under More. Each button only asks the page to
// open a panel, so the page keeps owning what is open.
export default function ManifestActionRail({
    summary,
    closed,
    scanOffActive,
    status,
    finished,
    canClose,
    mustTravelsInBay,
    onOpen,
    onToggleScanOff,
}: Props) {
    return (
        <ActionRail>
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
                icon={Siren}
                label="Must travel"
                tone={mustTravelsInBay > 0 ? 'danger' : 'default'}
                badge={mustTravelsInBay || undefined}
                onClick={() => onOpen('mustTravel')}
            />
            <RailButton
                icon={PackageMinus}
                label={scanOffActive ? 'Done' : 'Scan off'}
                tone={scanOffActive ? 'danger' : 'default'}
                onClick={onToggleScanOff}
                disabled={closed}
            />
            <RailButton
                icon={MessageSquare}
                label="Message"
                onClick={() => onOpen('message')}
            />
            {/* Only on a trailer carrying dangerous goods; it is also under More. */}
            {summary.dg_items.length > 0 && (
                <RailButton
                    icon={TriangleAlert}
                    label="DG map"
                    badge={summary.dg_items.length}
                    tone={
                        summary.segregation.issues.some(
                            (issue) => issue.status !== 'undecided',
                        )
                            ? 'danger'
                            : 'default'
                    }
                    onClick={() => onOpen('map')}
                />
            )}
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
