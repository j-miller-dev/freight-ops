import { Head } from '@inertiajs/react';
import { ArrowDown, Check, LogIn } from 'lucide-react';
import BeforeAfterBars from '@/components/landing/before-after-bars';
import CountUp from '@/components/landing/count-up';
import FeatureMedia from '@/components/landing/feature-media';
import Reveal from '@/components/landing/reveal';
import { Button } from '@/components/ui/button';
import {
    closing,
    comparison,
    features,
    hero,
    showIllustrativeNote,
    stats,
} from '@/lib/landing-content';
import { cn } from '@/lib/utils';

// A public, scroll-down page you can send as a link: what it does, shown.
export default function Overview() {
    return (
        <>
            <Head title="Overview" />

            <div className="min-h-screen bg-background text-foreground">
                <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
                    <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
                        <span className="text-lg font-bold tracking-tight">
                            {hero.eyebrow}
                        </span>
                        <Button asChild variant="outline" size="sm">
                            <a href="/login">
                                <LogIn /> Open the app
                            </a>
                        </Button>
                    </div>
                </header>

                <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
                    <Reveal>
                        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
                            {hero.title}
                        </h1>
                        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
                            {hero.subtitle}
                        </p>
                        <Button asChild size="lg" className="mt-8">
                            <a href="#features">
                                See how it works <ArrowDown />
                            </a>
                        </Button>
                    </Reveal>
                </section>

                <section className="border-y bg-muted/40">
                    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:grid-cols-3">
                        {stats.map((stat) => (
                            <Reveal key={stat.label} className="text-center">
                                <p className="text-5xl font-bold text-primary">
                                    <CountUp
                                        value={stat.value}
                                        prefix={stat.prefix}
                                        suffix={stat.suffix}
                                    />
                                </p>
                                <p className="mt-2 text-muted-foreground">
                                    {stat.label}
                                </p>
                            </Reveal>
                        ))}
                    </div>
                </section>

                <section className="mx-auto max-w-3xl px-4 py-20">
                    <Reveal>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Where the time goes
                        </h2>
                        <p className="mt-2 mb-8 text-muted-foreground">
                            The same jobs, before and after.
                        </p>
                    </Reveal>
                    <BeforeAfterBars rows={comparison} />
                    {showIllustrativeNote && (
                        <p className="mt-6 text-xs text-muted-foreground">
                            Illustrative figures for this concept. To be
                            replaced with measured timings.
                        </p>
                    )}
                </section>

                <section
                    id="features"
                    className="mx-auto max-w-6xl space-y-24 px-4 pb-24"
                >
                    {features.map((feature, index) => (
                        <Reveal
                            key={feature.id}
                            className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14"
                        >
                            <div
                                className={cn(index % 2 === 1 && 'lg:order-2')}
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
                            <FeatureMedia media={feature.media} />
                        </Reveal>
                    ))}
                </section>

                <section className="border-t bg-primary text-primary-foreground">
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
