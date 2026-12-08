import { QrCode, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import { getJson, HttpError, postJson } from '@/lib/http';

export type PhotoLinkTarget =
    | { kind: 'trailer'; manifestId: string; section?: string | null }
    | { kind: 'handling_unit'; barcode: string }
    | { kind: 'trailer_fault'; faultId: string };

type Link = { id: string; url: string; expires_at: string; max_photos: number };
type Status = { photos_taken: number; max_photos: number; state: string };

const POLL_MS = 3000;

type Props = {
    target: PhotoLinkTarget;
    // Called each time more photos arrive, so the screen can refresh its own list.
    onReceived?: (total: number) => void;
};

// "Take this photo on your phone": a QR code that opens a one-trailer, 15
// minute photo page on any phone. The phone signs in, so every photo is
// someone's. This screen shows how many have arrived.
export default function PhotoLinkPanel({ target, onReceived }: Props) {
    const [link, setLink] = useState<Link | null>(null);
    const [status, setStatus] = useState<Status | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const lastSeen = useRef(0);
    const onReceivedRef = useRef(onReceived);

    useEffect(() => {
        onReceivedRef.current = onReceived;
    }, [onReceived]);

    useEffect(() => {
        if (!link) {
            return;
        }

        let active = true;

        const id = setInterval(() => {
            getJson<{ data: Status }>(`/photo-requests/${link.id}`)
                .then((json) => {
                    if (!active) {
                        return;
                    }

                    setStatus(json.data);

                    if (json.data.photos_taken > lastSeen.current) {
                        lastSeen.current = json.data.photos_taken;
                        onReceivedRef.current?.(json.data.photos_taken);
                        toast.success('Photo received from the phone.');
                    }
                })
                .catch(() => undefined);
        }, POLL_MS);

        return () => {
            active = false;
            clearInterval(id);
        };
    }, [link]);

    async function create() {
        setBusy(true);
        setError('');

        try {
            const body =
                target.kind === 'trailer'
                    ? {
                          kind: 'trailer',
                          manifest_id: target.manifestId,
                          section: target.section ?? null,
                      }
                    : target.kind === 'handling_unit'
                      ? { kind: 'handling_unit', barcode: target.barcode }
                      : { kind: 'trailer_fault', fault_id: target.faultId };
            const json = await postJson<{ data: Link }>(
                '/photo-requests',
                body,
            );

            lastSeen.current = 0;
            setStatus(null);
            setLink(json.data);
        } catch (caught) {
            setError(
                caught instanceof HttpError
                    ? caught.message
                    : 'Could not make a code. Try again.',
            );
        } finally {
            setBusy(false);
        }
    }

    const state = status?.state ?? 'ok';
    const finished = state !== 'ok';

    if (!link || finished) {
        return (
            <div className="space-y-2">
                {finished && link && (
                    <p className="text-sm text-muted-foreground">
                        {state === 'full'
                            ? 'That code has taken all its photos.'
                            : 'That code has expired.'}
                    </p>
                )}
                {error && <AlertError errors={[error]} />}
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => void create()}
                    disabled={busy}
                >
                    {link ? <QrCode /> : <Smartphone />}
                    {link ? 'Make a new code' : 'Take photos on your phone'}
                </Button>
            </div>
        );
    }

    const taken = status?.photos_taken ?? 0;
    const expires = new Date(link.expires_at).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
    });

    return (
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-4 text-center">
            <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={link.url} size={196} title="Photo link" />
            </div>
            <p className="font-medium">Scan with your phone's camera</p>
            <p className="text-sm text-muted-foreground">
                Sign in on the phone, then take the photo
                {link.max_photos === 1 ? '' : 's'}. Works until {expires}, for
                up to {link.max_photos}{' '}
                {link.max_photos === 1 ? 'photo' : 'photos'}.
            </p>
            <p className="text-sm font-semibold">
                {taken === 0
                    ? 'Waiting for the first photo…'
                    : `${taken} ${taken === 1 ? 'photo' : 'photos'} received`}
            </p>
        </div>
    );
}
