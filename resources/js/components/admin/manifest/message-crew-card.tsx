import { MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { HttpError, postJson } from '@/lib/http';

export type CrewMember = { id: number; name: string; loaded_count: number };

// One tap to fill the box with the messages a scaler sends most; they can still edit it.
const QUICK_MESSAGES = [
    'Stop loading - hold where you are',
    'Driver is here, finish up',
    'ETD is close, prioritise what is ready',
    'Check your DG and food placement before closing',
];

export default function MessageCrewCard({
    manifestId,
    crew,
}: {
    manifestId: string;
    crew: CrewMember[];
}) {
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [messageResult, setMessageResult] = useState<string | null>(null);
    const [messageError, setMessageError] = useState('');

    async function sendMessage() {
        const text = message.trim();

        if (!text) {
            return;
        }

        setSending(true);
        setMessageError('');
        setMessageResult(null);

        try {
            const json = await postJson<{ data: { sent_to: number } }>(
                `/admin/manifests/${manifestId}/broadcast`,
                { message: text },
            );
            const count = json.data.sent_to;

            setMessageResult(
                count === 0
                    ? 'No loaders are on this trailer right now.'
                    : `Sent to ${count} ${count === 1 ? 'loader' : 'loaders'} on this trailer.`,
            );

            if (count > 0) {
                setMessage('');
            }
        } catch (error) {
            setMessageError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not send the message.',
            );
        } finally {
            setSending(false);
        }
    }

    return (
        <Card className="rounded-3xl shadow-xs">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="size-5 text-muted-foreground" />
                    Message the loaders on this trailer
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="text-sm">
                    {crew.length === 0 ? (
                        <p className="text-muted-foreground">
                            Nobody has this trailer open right now.
                        </p>
                    ) : (
                        <ul className="flex flex-wrap gap-2">
                            {crew.map((member) => (
                                <li
                                    key={member.id}
                                    className="rounded-full bg-muted px-3 py-1 font-medium"
                                >
                                    {member.name}
                                    <span className="font-normal text-muted-foreground">
                                        {' '}
                                        · {member.loaded_count} loaded
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    {QUICK_MESSAGES.map((text) => (
                        <Button
                            key={text}
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-auto max-w-full py-1.5 text-left whitespace-normal"
                            disabled={sending}
                            onClick={() => setMessage(text)}
                        >
                            {text}
                        </Button>
                    ))}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <Textarea
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="e.g. Hold the last 3 pallets until the driver is here"
                        maxLength={200}
                        rows={2}
                        disabled={sending}
                        className="flex-1"
                    />
                    <Button
                        type="button"
                        size="touch"
                        onClick={() => void sendMessage()}
                        disabled={sending || message.trim() === ''}
                    >
                        <Send />
                        {sending ? 'Sending…' : 'Send'}
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    {message.length}/200 · It appears as a callout on the screen
                    of every loader currently on this trailer, and in their
                    notifications.
                </p>
                {messageResult && (
                    <p className="text-sm font-medium">{messageResult}</p>
                )}
                {messageError && <AlertError errors={[messageError]} />}
            </CardContent>
        </Card>
    );
}
