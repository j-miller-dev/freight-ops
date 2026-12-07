import type { Truck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function Section({
    title,
    icon: Icon,
    children,
}: {
    title: string;
    icon: typeof Truck;
    children: React.ReactNode;
}) {
    return (
        <Card className="rounded-3xl shadow-xs">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="size-5 text-muted-foreground" />
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">{children}</CardContent>
        </Card>
    );
}
