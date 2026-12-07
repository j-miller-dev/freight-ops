import { router } from '@inertiajs/react';
import { CheckCircle2, FileText, Printer, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import Section from '@/components/admin/manifest/section';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import { HttpError, postJson } from '@/lib/http';
import { cn } from '@/lib/utils';

export type Paperwork = {
    closed: boolean;
    ready: boolean;
    documents: {
        key: string;
        label: string;
        ready: boolean;
        optional: boolean;
        detail: string;
    }[];
    sent: { at: string; by: string | null } | null;
};

export default function PaperworkCard({
    manifestId,
    paperwork,
}: {
    manifestId: string;
    paperwork: Paperwork;
}) {
    const [sendingPaperwork, setSendingPaperwork] = useState(false);
    const [paperworkError, setPaperworkError] = useState('');

    async function sendPaperwork() {
        setSendingPaperwork(true);
        setPaperworkError('');

        try {
            await postJson(`/admin/manifests/${manifestId}/paperwork/send`);
            toast.success('Paperwork sent to the office.');
            // Show the pack that went: every sheet, one after the other.
            router.visit(`/admin/manifests/${manifestId}/paperwork`);
        } catch (error) {
            setPaperworkError(
                error instanceof HttpError
                    ? error.message
                    : 'Could not send the paperwork.',
            );
        } finally {
            setSendingPaperwork(false);
        }
    }

    return (
        <Section title="Paperwork for the office" icon={FileText}>
            <ul className="space-y-2">
                {paperwork.documents.map((document) => (
                    <li key={document.key} className="flex items-start gap-2">
                        <CheckCircle2
                            className={cn(
                                'mt-0.5 size-4 shrink-0',
                                document.ready
                                    ? 'text-success'
                                    : document.optional
                                      ? 'text-muted-foreground'
                                      : 'text-warning',
                            )}
                        />
                        <span>
                            <span className="block font-medium">
                                {document.label}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {document.detail}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            {paperwork.sent && (
                <p className="rounded-xl bg-success/10 px-3 py-2 text-success">
                    Sent{' '}
                    {new Date(paperwork.sent.at).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                    })}
                    {paperwork.sent.by ? ` by ${paperwork.sent.by}` : ''}
                </p>
            )}
            {!paperwork.closed && (
                <p className="text-xs text-muted-foreground">
                    Close the manifest on the loading screen, then send the
                    paperwork.
                </p>
            )}
            {paperworkError && <AlertError errors={[paperworkError]} />}
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild>
                    <a
                        href={`/admin/manifests/${manifestId}/paperwork`}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <Printer /> Preview packet
                    </a>
                </Button>
                <Button
                    disabled={!paperwork.closed || sendingPaperwork}
                    onClick={() => void sendPaperwork()}
                >
                    <Send />
                    {sendingPaperwork
                        ? 'Sending…'
                        : paperwork.sent
                          ? 'Send again'
                          : 'Send to office'}
                </Button>
            </div>
        </Section>
    );
}
