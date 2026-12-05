import { Link } from '@inertiajs/react';
import { Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Opens the yard map: pick a destination and see exactly where to drop it.
export default function WarehouseMapDialog() {
    return (
        <Button
            asChild
            variant="outline"
            size="lg"
            className="gap-2"
            aria-label="Warehouse map"
        >
            <Link href="/unload/map">
                <MapIcon />
                <span className="hidden sm:inline">Map</span>
            </Link>
        </Button>
    );
}
