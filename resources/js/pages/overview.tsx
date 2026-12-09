import { Head } from '@inertiajs/react';
import { ArrowDown, Check, ChevronDown, Leaf, LogIn, Send } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import FeatureMedia from '@/components/landing/feature-media';
import FlagLegend from '@/components/landing/flag-legend';
import Reveal from '@/components/landing/reveal';
import ThenNow from '@/components/landing/then-now';
import { Button } from '@/components/ui/button';
import {
    about,
    closing,
    features,
    flags,
    flagsIntro,
    glance,
    goal,
    hero,
    meta,
    moreFeatures,
    moreGlance,
    next,
    officeFeatures,
    paperless,
    thenNow,
} from '@/lib/landing-content';
import type { Feature } from '@/lib/landing-content';
import { cn } from '@/lib/utils';

function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
    return (
        <Reveal className="mb-8 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
            {subtitle && (
                <p className="mt-2 text-lg text-muted-foreground">{subtitle}</p>
            )}
        </Reveal>
    );
}

// Words on one side, the clip on the other, swapping sides down the page.
function FeatureRows({ items }: { items: Feature[] }) {
    return (
        <section className="mx-auto max-w-7xl space-y-24 px-4 py-20 lg:space-y-32">
            {items.map((feature, index) => (
                <div key={feature.id} id={feature.id} className="scroll-mt-20">
                    <Reveal className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
                        <div
                            className={cn(
                                'lg:col-span-5',
                                index % 2 === 1 && 'lg:order-2',
                            )}
                        >
                            <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                {feature.title}
                            </h3>
                            <p className="mt-3 text-lg text-muted-foreground">
                                {feature.benefit}
                            </p>
                            <ul className="mt-5 space-y-2">
                                {feature.points.map((point) => (
                                    <li key={point} className="flex gap-2">
                                        <Check className="mt-1 size-4 shrink-0 text-primary" />
                                        <span>{point}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="lg:col-span-7">
                            <FeatureMedia media={feature.media} />
                        </div>
                    </Reveal>
                </div>
            ))}
        </section>
    );
}

// The most visual feature, shown beside the headline on wide screens.
const heroClip = features.find((feature) => feature.id === 'dg')?.media;

// Jump links shown in the header on wide screens.
const SECTIONS = [
    { id: 'about', label: 'About' },
    { id: 'speed', label: 'Features' },
    { id: 'flags', label: 'Freight flags' },
    { id: 'admin', label: 'The office' },
    { id: 'next', label: 'What is next' },
];

const isHidden = (id: string) => moreGlance.some((item) => item.id === id);

function subscribeToHash(onChange: () => void) {
    window.addEventListener('hashchange', onChange);

    return () => window.removeEventListener('hashchange', onChange);
}

// The extra features stay closed until asked for. A link to one of them,
// followed or shared, opens them so it never leads nowhere.
function useMoreFeatures() {
    const hash = useSyncExternalStore(
        subscribeToHash,
        () => window.location.hash.slice(1),
        () => '',
    );
    // null until the reader presses the button or a link that needs it.
    const [choice, setChoice] = useState<boolean | null>(null);

    useEffect(() => {
        if (isHidden(hash)) {
            document.getElementById(hash)?.scrollIntoView();
        }
    }, [hash]);

    return {
        showMore: choice ?? isHidden(hash),
        setShowMore: setChoice,
        // Render the section now, so the link's own jump can find it.
        openFor: (id: string) => {
            if (isHidden(id)) {
                flushSync(() => setChoice(true));
            }
        },
    };
}

// A public, scroll-down page you can send as a link: what changed, shown.
export default function Overview() {
    const { showMore, setShowMore, openFor } = useMoreFeatures();

    return (
        <>
            <Head title={meta.title} />

            <div
                data-wide-page
                className="min-h-screen bg-background text-foreground"
            >
                <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
                        <span className="text-lg font-bold tracking-tight">
                            {hero.eyebrow}
                        </span>
                        <nav
                            aria-label="Page sections"
                            className="hidden gap-8 text-sm font-medium text-muted-foreground lg:flex"
                        >
                            {SECTIONS.map((section) => (
                                <a
                                    key={section.id}
                                    href={`#${section.id}`}
                                    onClick={() => openFor(section.id)}
                                    className="hover:text-foreground"
                                >
                                    {section.label}
                                </a>
                            ))}
                        </nav>
                        <Button asChild variant="outline" size="sm">
                            <a href="/login">
                                <LogIn /> Try the demo
                            </a>
                        </Button>
                    </div>
                </header>

                <section className="mx-auto max-w-4xl px-4 py-10 text-center sm:py-20 lg:max-w-7xl lg:text-left">
                    <Reveal className="lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
                        <div className="lg:col-span-5">
                            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-6xl lg:text-5xl xl:text-6xl">
                                {hero.title}
                            </h1>
                            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground lg:mx-0">
                                {hero.subtitle}
                            </p>
                            <ul className="mt-8 grid grid-cols-2 gap-2 text-left">
                                {hero.does.map((item) => (
                                    <li
                                        key={item.label}
                                        className="rounded-2xl border bg-card p-3"
                                    >
                                        <span className="block font-bold text-primary">
                                            {item.label}
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {item.text}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                                <Button asChild size="lg">
                                    <a href="#speed">
                                        See the features <ArrowDown />
                                    </a>
                                </Button>
                                <Button asChild size="lg" variant="outline">
                                    <a href="/login">Try the live demo</a>
                                </Button>
                            </div>
                        </div>
                        {heroClip && (
                            <div className="hidden lg:col-span-7 lg:block">
                                <FeatureMedia media={heroClip} />
                            </div>
                        )}
                    </Reveal>
                </section>

                <section
                    id="about"
                    className="scroll-mt-14 border-y bg-muted/40"
                >
                    <Reveal className="mx-auto flex max-w-4xl flex-col items-center gap-8 px-4 py-14 sm:flex-row sm:items-start">
                        <img
                            src={about.photo.src}
                            alt={about.photo.alt}
                            width={480}
                            height={480}
                            loading="lazy"
                            className="size-40 shrink-0 rounded-full border sm:size-52"
                        />
                        <div>
                            <h2 className="text-3xl font-bold tracking-tight">
                                {about.title}
                            </h2>
                            <p className="mt-2 font-semibold text-primary">
                                {about.name}. {about.role}.
                            </p>
                            {about.story.map((paragraph) => (
                                <p
                                    key={paragraph}
                                    className="mt-4 text-lg text-muted-foreground"
                                >
                                    {paragraph}
                                </p>
                            ))}
                        </div>
                    </Reveal>
                </section>

                <section className="mx-auto max-w-4xl px-4 py-16 text-center">
                    <Reveal>
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            {goal.title}
                        </h2>
                        <p className="mx-auto mt-3 max-w-2xl text-lg text-muted-foreground">
                            {goal.body}
                        </p>
                        <ul className="mt-6 flex flex-wrap justify-center gap-2">
                            {goal.aims.map((aim) => (
                                <li
                                    key={aim}
                                    className="rounded-full bg-primary/10 px-4 py-2 font-semibold"
                                >
                                    {aim}
                                </li>
                            ))}
                        </ul>
                    </Reveal>
                </section>

                <nav
                    aria-label="Main features"
                    className="border-y bg-muted/40"
                >
                    <ol className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-8 sm:grid-cols-3 lg:grid-cols-6">
                        {glance.map((item, index) => (
                            <li key={item.id}>
                                <a
                                    href={`#${item.id}`}
                                    className="flex h-full items-center gap-3 rounded-2xl border bg-card p-3 font-semibold hover:border-primary"
                                >
                                    <span className="text-primary">
                                        {index + 1}
                                    </span>
                                    {item.label}
                                </a>
                            </li>
                        ))}
                    </ol>
                </nav>

                <FeatureRows items={features} />

                <section
                    id="flags"
                    className="mx-auto max-w-7xl scroll-mt-16 px-4 py-20"
                >
                    <Heading
                        title={flagsIntro.title}
                        subtitle={flagsIntro.subtitle}
                    />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {flags.map((flag) => (
                            <Reveal key={flag.look}>
                                <FlagLegend {...flag} />
                            </Reveal>
                        ))}
                    </div>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        {flagsIntro.control.map((item) => (
                            <Reveal key={item.label}>
                                <p className="h-full rounded-2xl border bg-card p-4">
                                    <span className="block font-semibold">
                                        Move it up or down: {item.label}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {item.text}
                                    </span>
                                </p>
                            </Reveal>
                        ))}
                        {flagsIntro.finding.map((item) => (
                            <Reveal key={item.label}>
                                <p className="rounded-2xl bg-primary/10 p-4">
                                    <span className="block font-semibold">
                                        Finding it: {item.label}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {item.text}
                                    </span>
                                </p>
                            </Reveal>
                        ))}
                    </div>
                </section>

                <section className="mx-auto max-w-3xl px-4 pb-16 text-center">
                    <Button
                        size="lg"
                        variant="outline"
                        aria-expanded={showMore}
                        aria-controls="more-features"
                        onClick={() => setShowMore(!showMore)}
                    >
                        {showMore
                            ? 'Show fewer features'
                            : `Show ${moreGlance.length} more features`}
                        <ChevronDown className={cn(showMore && 'rotate-180')} />
                    </Button>
                    <p className="mt-3 text-sm text-muted-foreground">
                        {moreGlance.map((item) => item.label).join(' · ')}
                    </p>
                </section>

                <div id="more-features">
                    {showMore && (
                        <>
                            <FeatureRows items={moreFeatures} />

                            <FeatureRows items={officeFeatures.slice(0, 1)} />

                            <section
                                id="paperwork"
                                className="scroll-mt-16 border-y bg-muted/40"
                            >
                                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 lg:grid-cols-12 lg:gap-14">
                                    <Reveal className="lg:col-span-5">
                                        <h2 className="text-3xl font-bold tracking-tight">
                                            {paperless.title}
                                        </h2>
                                        <p className="mt-3 text-lg text-muted-foreground">
                                            {paperless.subtitle}
                                        </p>
                                        <ul className="mt-6 space-y-4">
                                            {paperless.items.map((item) => (
                                                <li
                                                    key={item.label}
                                                    className="flex gap-3"
                                                >
                                                    <Check className="mt-1 size-5 shrink-0 text-primary" />
                                                    <span>
                                                        <span className="block font-semibold">
                                                            {item.label}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {item.text}
                                                        </span>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                        <p className="mt-6 flex gap-3 rounded-2xl bg-primary/10 p-4">
                                            <Send className="mt-1 size-5 shrink-0 text-primary" />
                                            <span>
                                                <span className="block font-semibold">
                                                    {paperless.send.label}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {paperless.send.text}
                                                </span>
                                            </span>
                                        </p>
                                        <p className="mt-4 flex gap-3 rounded-2xl border p-4">
                                            <Leaf className="mt-1 size-5 shrink-0 text-primary" />
                                            <span>
                                                <span className="block font-semibold">
                                                    {paperless.greener.label}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {paperless.greener.text}
                                                </span>
                                            </span>
                                        </p>
                                    </Reveal>
                                    <Reveal className="lg:col-span-7">
                                        <FeatureMedia media={paperless.media} />
                                    </Reveal>
                                </div>
                            </section>

                            <FeatureRows items={officeFeatures.slice(1)} />
                        </>
                    )}
                </div>

                <section
                    id="then-now"
                    className="mx-auto max-w-4xl scroll-mt-16 px-4 py-20"
                >
                    <Heading
                        title="Before and now"
                        subtitle="Real jobs, as the steps a person used to do and the steps they do now."
                    />
                    <ThenNow rows={thenNow} />
                </section>

                <section
                    id="next"
                    className="mx-auto max-w-4xl scroll-mt-16 px-4 py-20 lg:max-w-6xl"
                >
                    <Heading title={next.title} subtitle={next.subtitle} />
                    <ul className="divide-y rounded-3xl border bg-card lg:grid lg:grid-cols-2 lg:gap-4 lg:divide-y-0 lg:border-0 lg:bg-transparent">
                        {next.items.map((item) => (
                            <li
                                key={item.title}
                                className="px-5 py-4 lg:rounded-2xl lg:border lg:bg-card"
                            >
                                <p className="font-semibold">{item.title}</p>
                                <p className="text-sm text-muted-foreground">
                                    {item.needs}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="bg-primary text-primary-foreground">
                    <Reveal className="mx-auto max-w-3xl px-4 py-20 text-center">
                        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                            {closing.title}
                        </h2>
                        <p className="mt-4 text-lg opacity-90">
                            {closing.body}
                        </p>
                        <Button
                            asChild
                            size="lg"
                            variant="secondary"
                            className="mt-8"
                        >
                            <a href="/login">Try the live demo</a>
                        </Button>
                    </Reveal>
                </section>
            </div>
        </>
    );
}
