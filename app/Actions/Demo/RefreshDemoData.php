<?php

namespace App\Actions\Demo;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * Brings a demo deployment up to date: today's trailers, enough freight to
 * load and unload, and yesterday's cleared away. Safe to run as often as you like.
 */
class RefreshDemoData
{
    public function __construct(
        private readonly PrepareDemoYard $yard,
        private readonly CreateDemoManifests $manifests,
        private readonly DemoFreight $freight,
        private readonly MoveDemoFreight $movement,
    ) {}

    /**
     * @return array{closed: int, shipped: int, manifests: int, pending: int, arrived: int}
     */
    public function handle(CarbonImmutable $now): array
    {
        // Like a seeder, this fills models directly rather than through a form.
        return Model::unguarded(fn (): array => $this->refresh($now));
    }

    /**
     * @return array{closed: int, shipped: int, manifests: int, pending: int, arrived: int}
     */
    private function refresh(CarbonImmutable $now): array
    {
        $yard = $this->yard->handle();

        // The depot's own day decides how busy it is and which list the trailers are on.
        $day = $now->setTimezone((string) config('freight.timezone'))->startOfDay();

        // Clear the old first, so the top-ups below replace what has just left.
        $moved = $this->movement->handle($yard, $now, $day);

        return $moved
            + ['manifests' => $this->manifests->handle($yard, $day)]
            + $this->freight->handle($yard, $now, $day);
    }
}
