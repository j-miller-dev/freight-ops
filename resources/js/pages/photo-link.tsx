import { Head, router } from '@inertiajs/react';
import {
    Camera,
    CheckCircle2,
    Image as ImageIcon,
    TriangleAlert,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HttpError, postForm, postJson } from '@/lib/http';
import { shrinkPhoto } from '@/lib/shrink-photo';
import { cn } from '@/lib/utils';

type Props = {
    token: string;
    state: 'ok' | 'invalid' | 'expired' | 'full';
    signed_in: boolean;
    label: string | null;
    section: string | null;
    sections: { value: string; label: string }[];
    remaining: number;
};

const PROBLEM: Record<string, string> = {
    invalid: 'This photo link is not valid. Ask for a new code.',
    expired: 'This photo link has expired. Ask for a new code.',
    full: 'This code has taken all the photos it allows. Ask for a new code.',
};

function Shell({ children }: { children: React.ReactNode }) {
    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-background p-6 text-foreground">
            {children}
        </main>
    );
}

// What a phone sees after scanning a photo QR code. Sign in with the usual
// PIN, then one big button. It can add photos to this one thing and nothing else.
export default function PhotoLink({
    token,
    state,
    signed_in: signedIn,
    label,
    section,
    sections,
    remaining: initialRemaining,
}: Props) {
    const [username, setUsername] = useState('');
    const [pin, setPin] = useState('');
    const [signingIn, setSigningIn] = useState(false);
    const [signInError, setSignInError] = useState('');
    const [chosen, setChosen] = useState<string | null>(null);
    const [remaining, setRemaining] = useState(initialRemaining);
    const [sent, setSent] = useState(0);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const gallery = useRef<HTMLInputElement>(null);

    async function signIn(event: FormEvent) {
        event.preventDefault();
        setSigningIn(true);
        setSignInError('');

        try {
            await postJson('/login/pin', { username, pin });
            router.reload();
        } catch (caught) {
            setSignInError(
                caught instanceof HttpError
                    ? caught.message
                    : 'Could not sign in. Try again.',
            );
        } finally {
            setSigningIn(false);
        }
    }

    // One or several photos, from the camera or the gallery. They go up one at a
    // time, and stop when the link's allowance is used.
    async function onPhoto(event: ChangeEvent<HTMLInputElement>) {
        const files = Array.from(event.target.files ?? []);
        event.target.value = '';

        if (files.length === 0) {
            return;
        }

        setUploading(true);
        setError('');

        let left = remaining;

        try {
            for (const file of files) {
                if (left <= 0) {
                    break;
                }

                const body = new FormData();
                body.append('photo', await shrinkPhoto(file));

                if (chosen) {
                    body.append('section', chosen);
                }

                const json = await postForm<{
                    data: { photos_taken: number; max_photos: number };
                }>(`/p/${token}/photo`, body);

                left = json.data.max_photos - json.data.photos_taken;
                setSent((count) => count + 1);
                setRemaining(left);
            }
        } catch (caught) {
            setError(
                caught instanceof HttpError
                    ? caught.message
                    : 'The photo did not upload. Check your signal and try again.',
            );
        } finally {
            setUploading(false);
        }
    }

    if (state !== 'ok') {
        return (
            <Shell>
                <Head title="Photo link" />
                <div className="flex items-start gap-3 rounded-2xl bg-muted p-4">
                    <TriangleAlert className="mt-0.5 size-6 shrink-0" />
                    <p>{PROBLEM[state]}</p>
                </div>
            </Shell>
        );
    }

    if (!signedIn) {
        return (
            <Shell>
                <Head title="Sign in to add photos" />
                <div>
                    <h1 className="text-2xl font-bold">Add photos</h1>
                    <p className="text-muted-foreground">
                        Sign in so the photos are recorded as yours.
                    </p>
                </div>
                <form onSubmit={signIn} className="space-y-3">
                    <Input
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        placeholder="Username"
                        autoCapitalize="none"
                        autoComplete="username"
                        className="h-14 text-lg"
                    />
                    <Input
                        value={pin}
                        onChange={(event) => setPin(event.target.value)}
                        placeholder="PIN"
                        inputMode="numeric"
                        type="password"
                        autoComplete="current-password"
                        className="h-14 text-lg"
                    />
                    {signInError && <AlertError errors={[signInError]} />}
                    <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={signingIn || username === '' || pin === ''}
                    >
                        {signingIn ? 'Signing in…' : 'Sign in'}
                    </Button>
                </form>
            </Shell>
        );
    }

    const needsSection = section === null && sections.length > 0;
    const canTake = remaining > 0 && (!needsSection || chosen !== null);

    return (
        <Shell>
            <Head title="Add photos" />
            <div>
                <h1 className="text-2xl font-bold">{label}</h1>
                <p className="text-muted-foreground">
                    {remaining > 0
                        ? `You can add up to ${remaining} more.`
                        : 'That is all the photos this code takes.'}
                </p>
            </div>

            {needsSection && remaining > 0 && (
                <div className="flex flex-wrap gap-2">
                    {sections.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => setChosen(option.value)}
                            className={cn(
                                'rounded-full border px-4 py-2 text-sm font-medium',
                                chosen === option.value
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'bg-card',
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            )}

            <input
                ref={input}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => void onPhoto(event)}
            />

            {/* No camera capture on this one: it opens the phone's photo gallery, for a broken or missing camera. */}
            <input
                ref={gallery}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => void onPhoto(event)}
            />

            <Button
                size="lg"
                className="h-20 w-full text-xl"
                onClick={() => input.current?.click()}
                disabled={!canTake || uploading}
            >
                <Camera className="size-7" />
                {uploading ? 'Uploading…' : 'Take a photo'}
            </Button>

            <Button
                size="lg"
                variant="outline"
                className="h-14 w-full text-lg"
                onClick={() => gallery.current?.click()}
                disabled={!canTake || uploading}
            >
                <ImageIcon className="size-6" />
                Choose from your photos
            </Button>

            {needsSection && chosen === null && remaining > 0 && (
                <p className="text-center text-sm text-muted-foreground">
                    Pick which part of the trailer first.
                </p>
            )}

            {error && <AlertError errors={[error]} />}

            {sent > 0 && (
                <p className="flex items-center justify-center gap-2 font-medium text-success">
                    <CheckCircle2 className="size-5" />
                    {sent} {sent === 1 ? 'photo' : 'photos'} added
                </p>
            )}
        </Shell>
    );
}
