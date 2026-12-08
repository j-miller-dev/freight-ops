import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    Bell,
    Clock,
    FileText,
    MessageSquare,
    OctagonAlert,
    ShieldAlert,
    Siren,
    Truck,
    Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePolling } from '@/hooks/use-polling';
import { formatWeight } from '@/lib/format-weight';
import { getJson, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';

type ManifestFinishedItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\ManifestLoadingFinished';
    data: {
        manifest_id: string;
        manifest_number: string;
        trailer_name: string | null;
        finished_by: string;
        pallets_loaded: number;
        equipment: Record<string, number>;
        // Absent on notices sent before this was recorded.
        outstanding?: number;
    };
};

type HandlingUnitExceptionReportedItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\HandlingUnitExceptionReported';
    data: {
        handling_unit_id: string;
        barcode: string;
        connote_number: string | null;
        category: string;
        category_label: string;
        reason: string | null;
        reason_label: string | null;
        note: string | null;
        location_code: string | null;
        reported_by: string;
    };
};

type TrailerFaultReportedItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\TrailerFaultReported';
    data: {
        fault_id: string;
        trailer_label: string;
        manifest_number: string;
        category: string;
        category_label: string;
        note: string | null;
        reported_by: string;
    };
};

type UnscannableFreightReportedItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\UnscannableFreightReported';
    data: {
        manifest_id: string;
        manifest_number: string;
        reason: string;
        description: string | null;
        reported_by: string;
    };
};

type ManifestDepartureAtRiskItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\ManifestDepartureAtRisk';
    data: {
        manifest_id: string;
        manifest_number: string;
        trailer_name: string | null;
        departs_at: string | null;
    };
};

type FoodNearDangerousGoodsItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\FoodNearDangerousGoods';
    data: {
        manifest_id: string;
        manifest_number: string;
        dg_classes: string[];
    };
};

type ManifestBroadcastItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\ManifestBroadcast';
    data: {
        manifest_id: string;
        manifest_number: string;
        sender_name: string;
        message: string;
    };
};

type IbcNeedsEipStickerItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\IbcNeedsEipSticker';
    data: {
        handling_unit_id: string;
        barcode: string;
        connote_number: string | null;
        sender_name: string | null;
        manifest_id: string;
        manifest_number: string;
        flagged_by: string;
        dg_class?: string | null;
        un_number?: string | null;
        proper_shipping_name?: string | null;
    };
};

type ManifestOverDgThresholdItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\ManifestOverDgThreshold';
    data: {
        manifest_id: string;
        manifest_number: string;
        trailer_name: string | null;
        dg_kg: number;
        threshold_kg: number;
    };
};

type ManifestPaperworkSentItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\ManifestPaperworkSent';
    data: {
        manifest_id: string;
        manifest_number: string;
        trailer_name: string | null;
        sent_by: string;
        complete: boolean;
    };
};

type MustTravelsRaisedItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\MustTravelsRaised';
    data: {
        connotes: string[];
        destination_codes: string[];
        missing: number;
        added_by: string;
    };
};

type MustTravelsAtRiskItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\MustTravelsAtRisk';
    data: {
        connotes: string[];
        destination_code: string;
        departs_at: string;
        missing: number;
    };
};

type LoaderMessageSentItem = {
    id: string;
    read: boolean;
    created_at: string | null;
    type: 'App\\Notifications\\LoaderMessageSent';
    data: {
        manifest_id: string;
        manifest_number: string;
        trailer_name: string | null;
        message: string;
        sent_by: string;
    };
};

type Item =
    | LoaderMessageSentItem
    | MustTravelsAtRiskItem
    | MustTravelsRaisedItem
    | ManifestPaperworkSentItem
    | ManifestOverDgThresholdItem
    | IbcNeedsEipStickerItem
    | ManifestBroadcastItem
    | ManifestFinishedItem
    | HandlingUnitExceptionReportedItem
    | TrailerFaultReportedItem
    | UnscannableFreightReportedItem
    | ManifestDepartureAtRiskItem
    | FoodNearDangerousGoodsItem;

type Payload = { data: Item[]; unread_count: number };

const POLL_MS = 20_000;

function title(item: Item): string {
    if (item.type === 'App\\Notifications\\LoaderMessageSent') {
        return item.data.message;
    }

    if (item.type === 'App\\Notifications\\MustTravelsAtRisk') {
        return `${item.data.connotes.length} must travel for ${item.data.destination_code} not loaded`;
    }

    if (item.type === 'App\\Notifications\\MustTravelsRaised') {
        const count = item.data.connotes.length;

        return `${count} new must travel for ${item.data.destination_codes.join(', ')}`;
    }

    if (item.type === 'App\\Notifications\\ManifestPaperworkSent') {
        return `Paperwork for ${item.data.trailer_name ?? item.data.manifest_number} is ready`;
    }

    if (item.type === 'App\\Notifications\\ManifestOverDgThreshold') {
        return `${item.data.trailer_name ?? item.data.manifest_number} is over ${formatWeight(item.data.threshold_kg)} of dangerous goods`;
    }

    if (item.type === 'App\\Notifications\\IbcNeedsEipSticker') {
        return 'IBC needs an EIP sticker';
    }

    if (item.type === 'App\\Notifications\\ManifestBroadcast') {
        return `Message from ${item.data.sender_name}`;
    }

    if (item.type === 'App\\Notifications\\HandlingUnitExceptionReported') {
        return `Exception: ${item.data.category_label}`;
    }

    if (item.type === 'App\\Notifications\\TrailerFaultReported') {
        return `Trailer fault: ${item.data.category_label}`;
    }

    if (item.type === 'App\\Notifications\\UnscannableFreightReported') {
        return 'Freight that cannot be scanned';
    }

    if (item.type === 'App\\Notifications\\ManifestDepartureAtRisk') {
        return `${item.data.trailer_name ?? item.data.manifest_number} is close to departure`;
    }

    if (item.type === 'App\\Notifications\\FoodNearDangerousGoods') {
        return `${item.data.manifest_number} has food near dangerous goods`;
    }

    return `${item.data.trailer_name ?? item.data.manifest_number} finished loading`;
}

function description(item: Item): string {
    if (item.type === 'App\\Notifications\\LoaderMessageSent') {
        return [
            item.data.trailer_name,
            item.data.manifest_number,
            item.data.sent_by,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\MustTravelsAtRisk') {
        const { connotes, departs_at, missing } = item.data;
        const more = connotes.length - 3;

        return [
            `last trailer ${new Date(departs_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
            connotes.slice(0, 3).join(', ') + (more > 0 ? ` +${more}` : ''),
            missing > 0 && `${missing} missing`,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\MustTravelsRaised') {
        const { connotes, missing, added_by } = item.data;
        const more = connotes.length - 3;

        return [
            connotes.slice(0, 3).join(', ') + (more > 0 ? ` +${more}` : ''),
            missing > 0 && `${missing} to find`,
            `added by ${added_by}`,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\ManifestPaperworkSent') {
        return `${item.data.manifest_number} · sent by ${item.data.sent_by}${item.data.complete ? '' : ' · something was still outstanding'}`;
    }

    if (item.type === 'App\\Notifications\\ManifestOverDgThreshold') {
        return `${formatWeight(item.data.dg_kg)} declared · add or flip the placards before it leaves`;
    }

    if (item.type === 'App\\Notifications\\IbcNeedsEipSticker') {
        // What the EIP sticker needs, so the scaler does not have to look it up.
        const dangerousGoods = item.data.dg_class
            ? [
                  `Class ${item.data.dg_class}`,
                  item.data.un_number,
                  item.data.proper_shipping_name,
              ]
                  .filter(Boolean)
                  .join(' ')
            : 'no DG on record, check it';

        return [
            dangerousGoods,
            item.data.connote_number,
            item.data.sender_name,
            `manifest ${item.data.manifest_number}`,
            item.data.flagged_by,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\ManifestBroadcast') {
        return `${item.data.manifest_number} · ${item.data.message}`;
    }

    if (item.type === 'App\\Notifications\\HandlingUnitExceptionReported') {
        return [
            item.data.barcode,
            item.data.connote_number,
            item.data.reason_label,
            item.data.location_code && `behind ${item.data.location_code}`,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\TrailerFaultReported') {
        return [
            item.data.trailer_label,
            `manifest ${item.data.manifest_number}`,
            item.data.reported_by,
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\UnscannableFreightReported') {
        return [
            item.data.reason,
            item.data.description,
            `manifest ${item.data.manifest_number}`,
            item.data.reported_by,
            'at the nearest hut',
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\ManifestDepartureAtRisk') {
        const departs = item.data.departs_at
            ? new Date(item.data.departs_at).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
              })
            : null;

        return [
            `manifest ${item.data.manifest_number}`,
            departs && `departs ${departs}`,
            'loading not finished',
        ]
            .filter(Boolean)
            .join(' · ');
    }

    if (item.type === 'App\\Notifications\\FoodNearDangerousGoods') {
        return `Class ${item.data.dg_classes.join(', ')} is on this trailer with food`;
    }

    return `${item.data.manifest_number} · ${item.data.finished_by} · ${item.data.pallets_loaded} pallets · CHEP ${item.data.equipment.blue_pallets ?? 0} / Loscam ${item.data.equipment.red_pallets ?? 0}${item.data.outstanding ? ` · ${item.data.outstanding} part-loaded` : ''}`;
}

// A bell for scalers, supervisors and admins: trailers the loaders have just
// finished and pallets flagged as exceptions. Polled, so it needs no extra
// infrastructure.
export default function NotificationBell() {
    const [items, setItems] = useState<Item[]>([]);
    const [unread, setUnread] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const seen = useRef<number | null>(null);
    const activeRef = useRef(true);

    function load() {
        getJson<Payload>('/notifications')
            .then((json) => {
                if (!activeRef.current) {
                    return;
                }

                // Pop up when something new arrives after the first load.
                if (
                    seen.current !== null &&
                    json.unread_count > seen.current &&
                    json.data[0]
                ) {
                    toast.info(title(json.data[0]), {
                        description: description(json.data[0]),
                    });
                }

                seen.current = json.unread_count;
                setItems(json.data);
                setUnread(json.unread_count);
            })
            .catch(() => undefined);
    }

    useEffect(() => {
        activeRef.current = true;
        load();

        return () => {
            activeRef.current = false;
        };
    }, []);

    usePolling(load, POLL_MS);

    function open(item: Item) {
        setMenuOpen(false);
        setItems((current) =>
            current.map((entry) =>
                entry.id === item.id ? { ...entry, read: true } : entry,
            ),
        );

        if (!item.read) {
            setUnread((count) => Math.max(0, count - 1));
            seen.current = Math.max(0, (seen.current ?? 1) - 1);
            void postJson(`/notifications/${item.id}/read`).catch(
                () => undefined,
            );
        }

        if (
            item.type === 'App\\Notifications\\MustTravelsRaised' ||
            item.type === 'App\\Notifications\\MustTravelsAtRisk'
        ) {
            router.visit('/admin/must-travels');
        } else if (item.type === 'App\\Notifications\\ManifestPaperworkSent') {
            router.visit(`/admin/manifests/${item.data.manifest_id}/paperwork`);
        } else if (
            item.type === 'App\\Notifications\\IbcNeedsEipSticker' ||
            item.type === 'App\\Notifications\\LoaderMessageSent' ||
            item.type === 'App\\Notifications\\ManifestOverDgThreshold'
        ) {
            router.visit(`/admin/manifests/${item.data.manifest_id}`);
        } else if (
            item.type === 'App\\Notifications\\ManifestLoadingFinished' ||
            item.type === 'App\\Notifications\\ManifestDepartureAtRisk' ||
            item.type === 'App\\Notifications\\FoodNearDangerousGoods' ||
            item.type === 'App\\Notifications\\ManifestBroadcast'
        ) {
            router.visit(`/loading/manifests/${item.data.manifest_id}`);
        } else if (item.type === 'App\\Notifications\\TrailerFaultReported') {
            router.visit('/admin/operations');
        }
    }

    function markAllRead() {
        setItems((current) =>
            current.map((entry) => ({ ...entry, read: true })),
        );
        setUnread(0);
        seen.current = 0;
        void postJson('/notifications/read').catch(() => undefined);
    }

    return (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
                    className="relative flex size-10 items-center justify-center rounded-full border bg-card hover:bg-accent"
                >
                    <Bell className="size-5" />
                    {unread > 0 && (
                        <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-white">
                            {unread}
                        </span>
                    )}
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-96 p-0">
                <div className="flex items-center justify-between border-b px-4 py-3">
                    <p className="font-semibold">Notifications</p>
                    {unread > 0 && (
                        <button
                            type="button"
                            onClick={markAllRead}
                            className="text-sm font-medium text-primary"
                        >
                            Mark all read
                        </button>
                    )}
                </div>

                {items.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                        Nothing yet. You will see a trailer finish here as soon
                        as it happens.
                    </p>
                ) : (
                    <ul className="max-h-96 overflow-y-auto">
                        {items.map((item) => (
                            <li key={item.id}>
                                <button
                                    type="button"
                                    onClick={() => open(item)}
                                    className={cn(
                                        'flex w-full items-start gap-3 border-b px-4 py-3 text-left last:border-0 hover:bg-accent',
                                        !item.read && 'bg-primary/5',
                                    )}
                                >
                                    {item.type ===
                                    'App\\Notifications\\LoaderMessageSent' ? (
                                        <MessageSquare className="mt-0.5 size-5 shrink-0 text-warning" />
                                    ) : item.type ===
                                          'App\\Notifications\\MustTravelsRaised' ||
                                      item.type ===
                                          'App\\Notifications\\MustTravelsAtRisk' ? (
                                        <Siren className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    ) : item.type ===
                                      'App\\Notifications\\ManifestLoadingFinished' ? (
                                        <Truck className="mt-0.5 size-5 shrink-0 text-primary" />
                                    ) : item.type ===
                                      'App\\Notifications\\HandlingUnitExceptionReported' ? (
                                        <OctagonAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    ) : item.type ===
                                      'App\\Notifications\\TrailerFaultReported' ? (
                                        <Wrench className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    ) : item.type ===
                                      'App\\Notifications\\ManifestBroadcast' ? (
                                        <MessageSquare className="mt-0.5 size-5 shrink-0 text-primary" />
                                    ) : item.type ===
                                      'App\\Notifications\\ManifestDepartureAtRisk' ? (
                                        <Clock className="mt-0.5 size-5 shrink-0 text-warning" />
                                    ) : item.type ===
                                      'App\\Notifications\\ManifestPaperworkSent' ? (
                                        <FileText className="mt-0.5 size-5 shrink-0 text-primary" />
                                    ) : item.type ===
                                      'App\\Notifications\\ManifestOverDgThreshold' ? (
                                        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    ) : (
                                        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    )}
                                    <span className="min-w-0 flex-1">
                                        <span
                                            className={cn(
                                                'block text-sm',
                                                !item.read && 'font-semibold',
                                            )}
                                        >
                                            {title(item)}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {description(item)}
                                        </span>
                                        {item.created_at && (
                                            <span className="block text-xs text-muted-foreground">
                                                {new Date(
                                                    item.created_at,
                                                ).toLocaleTimeString([], {
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                })}
                                            </span>
                                        )}
                                    </span>
                                    {!item.read && (
                                        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
