import type { PointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
    onChange: (dataUrl: string | null) => void;
};

// A plain canvas rather than a library: one signature box, no typing, and
// the result is just a PNG the loader drew - nothing else to configure.
export default function SignaturePad({ onChange }: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const drawing = useRef(false);
    const hasDrawn = useRef(false);
    const [empty, setEmpty] = useState(true);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) {
            return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }, []);

    function point(event: PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current;

        if (!canvas) {
            return { x: 0, y: 0 };
        }

        const rect = canvas.getBoundingClientRect();

        return {
            x: ((event.clientX - rect.left) / rect.width) * canvas.width,
            y: ((event.clientY - rect.top) / rect.height) * canvas.height,
        };
    }

    function start(event: PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) {
            return;
        }

        drawing.current = true;
        canvas.setPointerCapture(event.pointerId);
        const { x, y } = point(event);
        ctx.beginPath();
        ctx.moveTo(x, y);
    }

    function move(event: PointerEvent<HTMLCanvasElement>) {
        if (!drawing.current) {
            return;
        }

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) {
            return;
        }

        const { x, y } = point(event);
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#111827';
        ctx.lineTo(x, y);
        ctx.stroke();
        hasDrawn.current = true;
        setEmpty(false);
    }

    function finish() {
        if (!drawing.current) {
            return;
        }

        drawing.current = false;
        const canvas = canvasRef.current;
        onChange(
            canvas && hasDrawn.current ? canvas.toDataURL('image/png') : null,
        );
    }

    function clear() {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) {
            return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        hasDrawn.current = false;
        setEmpty(true);
        onChange(null);
    }

    return (
        <div className="space-y-1.5">
            <div className="overflow-hidden rounded-xl border bg-white">
                <canvas
                    ref={canvasRef}
                    width={600}
                    height={160}
                    className="h-28 w-full touch-none"
                    onPointerDown={start}
                    onPointerMove={move}
                    onPointerUp={finish}
                    onPointerLeave={finish}
                />
            </div>
            <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                    {empty ? 'Sign above' : 'Signed'}
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={clear}>
                    Clear
                </Button>
            </div>
        </div>
    );
}
