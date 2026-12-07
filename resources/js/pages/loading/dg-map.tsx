import { Head } from '@inertiajs/react';
import { Printer } from 'lucide-react';
import PageHeader from '@/components/page-header';
import type { DgMapData } from '@/components/paperwork/dg-map-paper';
import DgMapPaper from '@/components/paperwork/dg-map-paper';
import { Button } from '@/components/ui/button';

export default function DgMap({ map }: { map: DgMapData }) {
    return (
        <>
            <Head title={`DG map ${map.manifest_number}`} />
            <div className="print:hidden">
                <PageHeader
                    title="Dangerous goods map"
                    subtitle={map.manifest_number}
                    actions={
                        <Button onClick={() => window.print()}>
                            <Printer /> Print
                        </Button>
                    }
                />
            </div>

            <DgMapPaper map={map} />
        </>
    );
}
