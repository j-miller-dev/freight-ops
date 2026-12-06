import { Check, X } from 'lucide-react';
import Reveal from '@/components/landing/reveal';
import type { ThenNowRow } from '@/lib/landing-content';

function Steps({ steps, kind }: { steps: string[]; kind: 'then' | 'now' }) {
    const Icon = kind === 'then' ? X : Check;

    return (
        <ol className="space-y-2">
            {steps.map((step) => (
                <li key={step} className="flex gap-2 text-sm">
                    <Icon
                        className={
                            kind === 'then'
                                ? 'mt-0.5 size-4 shrink-0 text-muted-foreground'
                                : 'mt-0.5 size-4 shrink-0 text-primary'
                        }
                    />
                    <span>{step}</span>
                </li>
            ))}
        </ol>
    );
}

// The old way beside the new, as the steps a person actually did.
export default function ThenNow({ rows }: { rows: ThenNowRow[] }) {
    return (
        <div className="space-y-6">
            {rows.map((row) => (
                <Reveal key={row.id}>
                    <article className="overflow-hidden rounded-3xl border bg-card">
                        <h3 className="border-b px-5 py-3 text-lg font-bold">
                            {row.title}
                        </h3>
                        <div className="grid gap-px bg-border md:grid-cols-2">
                            <div className="space-y-3 bg-muted/40 p-5">
                                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Before
                                </p>
                                <Steps steps={row.then} kind="then" />
                            </div>
                            <div className="space-y-3 bg-card p-5">
                                <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                                    Now
                                </p>
                                <Steps steps={row.now} kind="now" />
                            </div>
                        </div>
                        <p className="border-t bg-primary/10 px-5 py-3 text-sm font-medium">
                            {row.result}
                        </p>
                    </article>
                </Reveal>
            ))}
        </div>
    );
}
