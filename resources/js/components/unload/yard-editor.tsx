import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { TYPE_STYLE } from '@/components/unload/yard-grid';
import { cn } from '@/lib/utils';
import { gridSize } from '@/lib/yard-move';
import type { Square } from '@/lib/yard-move';
import type { YardArea } from '@/types/yard';

type Props = {
    areas: YardArea[];
    max: { rows: number; cols: number };
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    onMove: (id: string, to: Square | null) => void;
};

// A press that travels less than this is a tap, not a drag.
const DRAG_PIXELS = 8;

type Drag = { id: string; x: number; y: number; moved: boolean };

/** Where the finger or pointer let go: a square, the tray, or neither. */
function dropTarget(x: number, y: number): Square | 'tray' | null {
    const element = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>('[data-drop]');
    const drop = element?.dataset.drop;

    if (!drop) {
        return null;
    }

    if (drop === 'tray') {
        return 'tray';
    }

    const [row, col] = drop.split(',').map(Number);

    return { row, col };
}

// The yard as a board: drag an area to a square, or tap it and then tap the
// square. Pointer events rather than HTML drag and drop, which ignores touch.
export default function YardEditor({
    areas,
    max,
    selectedId,
    onSelect,
    onMove,
}: Props) {
    const [drag, setDrag] = useState<Drag | null>(null);
    // A drag ends with a click event of its own, which must not count as a tap.
    const dragged = useRef(false);

    const size = gridSize(areas, max);
    const unplaced = areas.filter((area) => area.row === null);
    const dragging = drag?.moved
        ? areas.find((area) => area.id === drag.id)
        : undefined;

    function press(event: ReactPointerEvent, id: string) {
        dragged.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ id, x: event.clientX, y: event.clientY, moved: false });
    }

    function travel(event: ReactPointerEvent) {
        if (!drag) {
            return;
        }

        const far =
            Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >
            DRAG_PIXELS;

        if (drag.moved || far) {
            dragged.current = true;
            setDrag({
                ...drag,
                x: event.clientX,
                y: event.clientY,
                moved: true,
            });
        }
    }

    function release(event: ReactPointerEvent) {
        if (drag?.moved) {
            const target = dropTarget(event.clientX, event.clientY);

            if (target) {
                onMove(drag.id, target === 'tray' ? null : target);
            }
        }

        setDrag(null);
    }

    // Tapping: the first tap picks an area up, the next one puts it down.
    function tap(area: YardArea | undefined, square: Square | null) {
        if (dragged.current) {
            dragged.current = false;

            return;
        }

        if (selectedId && area?.id === selectedId) {
            onSelect(null);
        } else if (selectedId && square) {
            onMove(selectedId, square);
        } else if (area) {
            onSelect(area.id);
        }
    }

    function chip(area: YardArea, square: Square | null) {
        return (
            <button
                key={area.id}
                type="button"
                data-drop={square ? `${square.row},${square.col}` : undefined}
                aria-pressed={selectedId === area.id}
                onPointerDown={(event) => press(event, area.id)}
                onPointerMove={travel}
                onPointerUp={release}
                onPointerCancel={() => setDrag(null)}
                onClick={(event) => {
                    event.stopPropagation();
                    tap(area, square);
                }}
                className={cn(
                    'flex min-h-16 min-w-16 cursor-grab touch-none flex-col items-center justify-center rounded-xl border-2 p-1 text-center select-none',
                    TYPE_STYLE[area.type] ?? 'bg-muted',
                    selectedId === area.id &&
                        'border-primary ring-4 ring-primary/40',
                    dragging?.id === area.id && 'opacity-30',
                    !area.is_active && 'border-dashed opacity-60',
                )}
            >
                <span className="text-sm font-bold">{area.code}</span>
                <span className="text-[11px] leading-tight text-muted-foreground">
                    {area.destination_code ?? area.type_label}
                </span>
            </button>
        );
    }

    return (
        <div className="space-y-3">
            <div
                data-drop="tray"
                onClick={() => selectedId && onMove(selectedId, null)}
                className="flex min-h-20 flex-wrap items-center gap-2 rounded-2xl border border-dashed p-2"
            >
                <span className="px-2 text-sm text-muted-foreground">
                    {unplaced.length === 0
                        ? 'Drop here to take an area off the map'
                        : 'Not on the map:'}
                </span>
                {unplaced.map((area) => chip(area, null))}
            </div>

            <div className="overflow-x-auto pb-1">
                <div
                    role="group"
                    aria-label="Yard map"
                    className="grid gap-2"
                    style={{
                        gridTemplateColumns: `repeat(${size.cols}, minmax(4rem, 1fr))`,
                    }}
                >
                    {Array.from(
                        { length: size.rows * size.cols },
                        (_, index) => {
                            const square = {
                                row: Math.floor(index / size.cols) + 1,
                                col: (index % size.cols) + 1,
                            };
                            const area = areas.find(
                                (candidate) =>
                                    candidate.row === square.row &&
                                    candidate.col === square.col,
                            );

                            return area ? (
                                chip(area, square)
                            ) : (
                                <button
                                    key={`${square.row},${square.col}`}
                                    type="button"
                                    data-drop={`${square.row},${square.col}`}
                                    aria-label={`Empty square, row ${square.row}, column ${square.col}`}
                                    onClick={() => tap(undefined, square)}
                                    className="min-h-16 rounded-xl border border-dashed border-border/70 bg-muted/30"
                                />
                            );
                        },
                    )}
                </div>
            </div>

            {dragging && drag && (
                // Follows the finger; lets the drop see what is underneath.
                <div
                    aria-hidden
                    className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-xl border-2 border-primary bg-card px-4 py-3 text-sm font-bold shadow-lg"
                    style={{ left: drag.x, top: drag.y }}
                >
                    {dragging.code}
                </div>
            )}
        </div>
    );
}
