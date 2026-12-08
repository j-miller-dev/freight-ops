import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Boxes,
    Camera,
    Lock,
    LayoutDashboard,
    Map as MapIcon,
    PackageOpen,
    Printer,
    Search,
    Star,
    Truck,
    Siren,
} from 'lucide-react';

// Roles that close and dispatch trailers, and so get the operations tools.
const OPERATIONS_ROLES = ['scaler', 'supervisor', 'admin'];

export default function Dashboard() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Home" />

            <div className="mb-8">
                <p className="text-muted-foreground">Signed in as</p>
                <h1 className="text-3xl font-bold tracking-tight">
                    {auth.user.name}
                </h1>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                {!OPERATIONS_ROLES.includes(auth.user.role ?? '') && (
                    <>
                        <Link
                            href="/loading"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl bg-primary p-6 text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
                        >
                            <Truck className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Load PUD
                                    </p>
                                    <p className="opacity-80">
                                        Scan pallets onto a manifest
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/unload"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <PackageOpen
                                className="size-14"
                                strokeWidth={1.5}
                            />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">Unload</p>
                                    <p className="text-muted-foreground">
                                        Scan a pallet, then take it to its bay
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/loading/labels"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Printer className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Reprint label
                                    </p>
                                    <p className="text-muted-foreground">
                                        For a damaged or unreadable pallet label
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>
                    </>
                )}

                <Link
                    href="/loading/in-depot"
                    className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                >
                    <Boxes className="size-14" strokeWidth={1.5} />
                    <div className="flex items-end justify-between">
                        <div>
                            <p className="text-3xl font-bold">In the depot</p>
                            <p className="text-muted-foreground">
                                What has been scanned in and is waiting
                            </p>
                        </div>
                        <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                    </div>
                </Link>

                {OPERATIONS_ROLES.includes(auth.user.role ?? '') && (
                    <>
                        <Link
                            href="/admin/operations"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <LayoutDashboard
                                className="size-14"
                                strokeWidth={1.5}
                            />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Operations
                                    </p>
                                    <p className="text-muted-foreground">
                                        Manifests, faults and exceptions at a
                                        glance
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/must-travels"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Siren className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Must travel
                                    </p>
                                    <p className="text-muted-foreground">
                                        Paste connotes and chase what has to go
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/photos"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Camera className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Trailer photos
                                    </p>
                                    <p className="text-muted-foreground">
                                        Drop a camera card and file it by
                                        trailer
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/flags"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Star className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Customer flags
                                    </p>
                                    <p className="text-muted-foreground">
                                        Priority customers and stock that can
                                        wait
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/seals"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Lock className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">Seals</p>
                                    <p className="text-muted-foreground">
                                        Type the first number, every trailer
                                        gets its seals
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/yard-map"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <MapIcon className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Yard map
                                    </p>
                                    <p className="text-muted-foreground">
                                        Move bays and point them at destinations
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>

                        <Link
                            href="/admin/connotes"
                            className="group flex min-h-48 flex-col justify-between rounded-3xl border bg-card p-6 shadow-xs transition-transform active:scale-[0.98]"
                        >
                            <Search className="size-14" strokeWidth={1.5} />
                            <div className="flex items-end justify-between">
                                <div>
                                    <p className="text-3xl font-bold">
                                        Connote lookup
                                    </p>
                                    <p className="text-muted-foreground">
                                        See where any freight is right now
                                    </p>
                                </div>
                                <ArrowRight className="size-8 transition-transform group-hover:translate-x-1" />
                            </div>
                        </Link>
                    </>
                )}
            </div>
        </>
    );
}
