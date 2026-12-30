import { execFileSync } from 'node:child_process';
import { appEnv } from '../playwright.config';

/**
 * Runs PHP in the app's context against the e2e database and returns what it
 * `return`s, decoded from JSON. Slow (a few hundred ms), so use it for setup
 * and for asserting what the server really stored, not in loops.
 */
export function php<T>(code: string): T {
    const output = execFileSync(
        'php',
        [
            'artisan',
            'tinker',
            '--execute',
            `echo "@@" . json_encode((function () { ${code} })()) . "@@";`,
        ],
        { env: { ...process.env, ...appEnv }, encoding: 'utf8' },
    );

    const match = output.match(/@@(.*)@@/s);

    if (!match) {
        throw new Error(`No result from PHP:\n${output}`);
    }

    return JSON.parse(match[1]) as T;
}

/**
 * The next clean pallet from the suite's own seed (E2E-0001 and up): pending,
 * unplaced, not on any manifest, bound for
 * Sydney, so scanning it raises no warnings.
 */
export function cleanPallet(skip = 0): { barcode: string; sender: string } {
    return php<{ barcode: string; sender: string }>(`
        $unit = App\\Models\\HandlingUnit::query()
            ->with('consignment')
            ->where('barcode', 'like', 'E2E-%')
            ->where('current_status', 'pending')
            ->whereNull('current_location_id')
            ->doesntHave('manifestItem')
            ->orderBy('barcode')
            ->skip(${skip})
            ->firstOrFail();

        return ['barcode' => $unit->barcode, 'sender' => $unit->consignment->sender_name];
    `);
}

/** An open manifest that nobody has finished loading. */
export function openManifestId(): string {
    return php<string>(`
        return App\\Models\\Manifest::query()
            ->where('status', 'open')
            ->whereNull('loading_finished_at')
            ->orderBy('manifest_number')
            ->value('id');
    `);
}

/** Two different open manifests, to show a queue only touches its own. */
export function twoOpenManifestIds(): [string, string] {
    return php<[string, string]>(`
        return App\\Models\\Manifest::query()
            ->where('status', 'open')
            ->whereNull('loading_finished_at')
            ->orderBy('manifest_number')
            ->limit(2)
            ->pluck('id')
            ->all();
    `);
}

export function eventsFor(barcode: string, types: string[]): number {
    return php<number>(`
        $unit = App\\Models\\HandlingUnit::where('barcode', '${barcode}')->firstOrFail();

        return App\\Models\\OperationalEvent::query()
            ->where('handling_unit_id', $unit->getKey())
            ->whereIn('event_type', ${JSON.stringify(types)})
            ->count();
    `);
}

export function manifestItemsFor(barcode: string): number {
    return php<number>(`
        $unit = App\\Models\\HandlingUnit::where('barcode', '${barcode}')->firstOrFail();

        return App\\Models\\ManifestItem::where('handling_unit_id', $unit->getKey())->count();
    `);
}

/** Stops the Sydney bay collecting Sydney freight and puts a new one in. */
export function moveBay(): void {
    php<boolean>(`
        $old = App\\Models\\Location::query()->where('code', 'SYD02')->firstOrFail();
        App\\Models\\Location::factory()->create([
            'depot_id' => $old->depot_id,
            'code' => 'SYD99',
            'destination_depot_id' => $old->destination_depot_id,
        ]);
        $old->forceFill(['destination_depot_id' => null])->save();

        return true;
    `);
}

export function restoreBay(): void {
    php<boolean>(`
        $new = App\\Models\\Location::query()->where('code', 'SYD99')->firstOrFail();
        App\\Models\\Location::query()->where('code', 'SYD02')
            ->update(['destination_depot_id' => $new->destination_depot_id]);
        $new->forceFill(['is_active' => false, 'destination_depot_id' => null])->save();

        return true;
    `);
}

/** The most recent move recorded for a pallet. */
export function lastMove(barcode: string): {
    type: string;
    to: string;
    overrideReason: string | null;
    suggested: string | null;
} {
    return php(`
        $unit = App\\Models\\HandlingUnit::where('barcode', '${barcode}')->firstOrFail();
        $event = App\\Models\\OperationalEvent::query()
            ->where('handling_unit_id', $unit->getKey())
            ->whereIn('event_type', ['staged', 'moved'])
            ->latest('received_at')
            ->firstOrFail();

        return [
            'type' => $event->event_type->value,
            'to' => $event->metadata['to_location_code'],
            'overrideReason' => $event->metadata['override_reason'] ?? null,
            'suggested' => $event->metadata['suggested_location_code'] ?? null,
        ];
    `);
}

/** What a scaler closing the trailer, or reopening it, does to its status. */
export function setManifestStatus(id: string, status: 'open' | 'closed'): void {
    php<boolean>(`
        App\\Models\\Manifest::query()->findOrFail('${id}')
            ->forceFill(['status' => '${status}'])->save();

        return true;
    `);
}

/** Books a pallet to a depot no trailer is going to, so scanning it warns. */
export function sendElsewhere(barcode: string): void {
    php<boolean>(`
        $unit = App\\Models\\HandlingUnit::where('barcode', '${barcode}')->firstOrFail();
        $unit->consignment->forceFill([
            'destination_depot_id' => App\\Models\\Depot::factory()->create()->getKey(),
        ])->save();

        return true;
    `);
}
