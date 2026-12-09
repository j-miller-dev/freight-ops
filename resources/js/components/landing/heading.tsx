import Reveal from '@/components/landing/reveal';

// A section title with an optional line under it, shared by the public pages.
export default function Heading({
    title,
    subtitle,
}: {
    title: string;
    subtitle?: string;
}) {
    return (
        <Reveal className="mb-8 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
            {subtitle && (
                <p className="mt-2 text-lg text-muted-foreground">{subtitle}</p>
            )}
        </Reveal>
    );
}
