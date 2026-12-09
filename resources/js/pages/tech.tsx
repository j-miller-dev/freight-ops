import { Head } from '@inertiajs/react';
import { Check, LogIn, X } from 'lucide-react';
import Heading from '@/components/landing/heading';
import Reveal from '@/components/landing/reveal';
import { Button } from '@/components/ui/button';
import {
    decisions,
    help,
    limits,
    quality,
    security,
    stack,
    techHero,
    techMeta,
} from '@/lib/tech-content';

// A public page for developers and IT: how the app is built, said plainly,
// including what is missing. The overview is for everyone else.
export default function Tech() {
    return (
        <>
            <Head title={techMeta.title} />

            <div
                data-wide-page
                className="min-h-screen bg-background text-foreground"
            >
                <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
                        <a
                            href="/overview"
                            className="text-lg font-bold tracking-tight"
                        >
                            freightOps
                        </a>
                        <nav
                            aria-label="Page sections"
                            className="hidden gap-8 text-sm font-medium text-muted-foreground lg:flex"
                        >
                            <a href="#stack" className="hover:text-foreground">
                                Stack
                            </a>
                            <a
                                href="#decisions"
                                className="hover:text-foreground"
                            >
                                Design choices
                            </a>
                            <a
                                href="#quality"
                                className="hover:text-foreground"
                            >
                                Testing
                            </a>
                            <a
                                href="#security"
                                className="hover:text-foreground"
                            >
                                Security
                            </a>
                            <a href="#help" className="hover:text-foreground">
                                Where help would count
                            </a>
                        </nav>
                        <Button asChild variant="outline" size="sm">
                            <a href="/login">
                                <LogIn /> Try the demo
                            </a>
                        </Button>
                    </div>
                </header>

                <section className="mx-auto max-w-4xl px-4 py-14 sm:py-20">
                    <Reveal>
                        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                            {techHero.title}
                        </h1>
                        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
                            {techHero.subtitle}
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <Button asChild size="lg">
                                <a href="/login">Try the live demo</a>
                            </Button>
                            <Button asChild size="lg" variant="outline">
                                <a href="/overview">See what it does</a>
                            </Button>
                        </div>
                    </Reveal>
                </section>

                <section
                    id="stack"
                    className="scroll-mt-16 border-y bg-muted/40"
                >
                    <div className="mx-auto max-w-6xl px-4 py-16">
                        <Heading title="The stack" />
                        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {stack.map((item) => (
                                <Reveal key={item.label}>
                                    <li className="h-full rounded-2xl border bg-card p-4">
                                        <span className="block font-bold text-primary">
                                            {item.label}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {item.text}
                                        </span>
                                    </li>
                                </Reveal>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    id="decisions"
                    className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16"
                >
                    <Heading
                        title="Choices worth a look"
                        subtitle="The decisions that shape how it behaves, and why."
                    />
                    <div className="grid gap-4 md:grid-cols-2">
                        {decisions.map((item) => (
                            <Reveal key={item.title}>
                                <div className="h-full rounded-2xl border bg-card p-5">
                                    <h3 className="text-lg font-semibold">
                                        {item.title}
                                    </h3>
                                    <p className="mt-2 text-muted-foreground">
                                        {item.text}
                                    </p>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                </section>

                <section
                    id="quality"
                    className="scroll-mt-16 border-y bg-muted/40"
                >
                    <div className="mx-auto max-w-4xl px-4 py-16">
                        <Heading title={quality.title} />
                        <ul className="space-y-3">
                            {quality.items.map((item) => (
                                <li key={item} className="flex gap-3 text-lg">
                                    <Check className="mt-1.5 size-5 shrink-0 text-primary" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    id="security"
                    className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16"
                >
                    <Heading
                        title={security.title}
                        subtitle="What is in place, and what is not yet."
                    />
                    <div className="grid gap-4 md:grid-cols-2">
                        <Reveal>
                            <div className="h-full rounded-2xl border bg-card p-5">
                                <h3 className="font-semibold text-primary">
                                    In place
                                </h3>
                                <ul className="mt-3 space-y-2">
                                    {security.inPlace.map((item) => (
                                        <li key={item} className="flex gap-2">
                                            <Check className="mt-1 size-4 shrink-0 text-primary" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </Reveal>
                        <Reveal>
                            <div className="h-full rounded-2xl border bg-card p-5">
                                <h3 className="font-semibold">Not yet</h3>
                                <ul className="mt-3 space-y-2">
                                    {security.notYet.map((item) => (
                                        <li key={item} className="flex gap-2">
                                            <X className="mt-1 size-4 shrink-0 text-muted-foreground" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </Reveal>
                    </div>
                </section>

                <section className="border-y bg-muted/40">
                    <div className="mx-auto max-w-4xl px-4 py-16">
                        <Heading
                            title="Limits to know about"
                            subtitle="Stated now, so nobody has to find them later."
                        />
                        <ul className="space-y-3">
                            {limits.map((item) => (
                                <li key={item} className="flex gap-3 text-lg">
                                    <X className="mt-1.5 size-5 shrink-0 text-muted-foreground" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    id="help"
                    className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16"
                >
                    <Heading
                        title="Where a team could help"
                        subtitle="The places where this stops being something one person can finish."
                    />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {help.map((item) => (
                            <Reveal key={item.title}>
                                <div className="h-full rounded-2xl border bg-card p-5">
                                    <h3 className="font-semibold">
                                        {item.title}
                                    </h3>
                                    <p className="mt-2 text-muted-foreground">
                                        {item.text}
                                    </p>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                </section>

                <section className="bg-primary text-primary-foreground">
                    <Reveal className="mx-auto max-w-3xl px-4 py-16 text-center">
                        <h2 className="text-3xl font-bold tracking-tight">
                            See it working
                        </h2>
                        <p className="mt-4 text-lg opacity-90">
                            The demo uses made-up data and always has a trailer
                            to load.
                        </p>
                        <div className="mt-8 flex flex-wrap justify-center gap-3">
                            <Button asChild size="lg" variant="secondary">
                                <a href="/login">Try the live demo</a>
                            </Button>
                            <Button
                                asChild
                                size="lg"
                                variant="outline"
                                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                            >
                                <a href="/overview">Back to the overview</a>
                            </Button>
                        </div>
                    </Reveal>
                </section>
            </div>
        </>
    );
}
