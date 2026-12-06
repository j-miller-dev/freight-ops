import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';

// Fades and lifts its children in as they scroll into view.
export default function Reveal({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    const { ref, inView } = useInView<HTMLDivElement>(0.15);

    return (
        <div
            ref={ref}
            className={cn(
                'transition-all duration-700 ease-out motion-reduce:transition-none',
                inView
                    ? 'translate-y-0 opacity-100'
                    : 'translate-y-6 opacity-0',
                className,
            )}
        >
            {children}
        </div>
    );
}
