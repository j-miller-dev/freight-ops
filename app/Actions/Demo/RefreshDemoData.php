<?php

namespace App\Actions\Demo;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * Brings a demo deployment up to date: today's trailers and enough freight to
 * load, unload and run. Safe to run as often as you like.
 */
class RefreshDemoData
{
    public function __construct(
        private readonly PrepareDemoYard $yard,
        private readonly CreateDemoManifests $manifests,
        private readonly DemoFreight $freight,
    ) {}

    /**
     * @return array{manifests: int, pending: int, held: int, listed: int}
     */
    public function handle(CarbonImmutable $now): array
    {
        // Like a seeder, this fills models directly rather than through a form.
        return Model::unguarded(fn (): array => $this->refresh($now));
    }

    /**
     * @return array{manifests: int, pending: int, held: int, listed: int}
     */
    private function refresh(CarbonImmutable $now): array
    {
        $yard = $this->yard->handle();

        // The depot's own day decides how busy it is and which list the trailers are on.
        $day = $now->setTimezone((string) config('freight.timezone'))->startOfDay();

        return ['manifests' => $this->manifests->handle($yard, $day)] + $this->freight->handle($yard, $now);
    }
}
