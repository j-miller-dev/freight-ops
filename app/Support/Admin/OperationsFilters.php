<?php

namespace App\Support\Admin;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

/**
 * Which manifests the operations overview shows: the depot they leave from,
 * where they are going, and the days. A new manifest is usually added the day
 * before or the day of, so the days start as yesterday and today.
 */
final class OperationsFilters
{
    public function __construct(
        public readonly string $origin,
        public readonly string $destination,
        public readonly string $from,
        public readonly string $to,
    ) {}

    public static function defaults(): self
    {
        $today = CarbonImmutable::now((string) config('freight.timezone'));

        return new self(
            (string) config('freight.home_depot_code'),
            '',
            $today->subDay()->toDateString(),
            $today->toDateString(),
        );
    }

    public static function fromRequest(Request $request): self
    {
        $defaults = self::defaults();
        $date = fn (mixed $value, string $fallback): string => is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1 ? $value : $fallback;
        $code = fn (mixed $value, string $fallback): string => is_string($value) && preg_match('/^[A-Za-z0-9]{0,10}$/', $value) === 1 ? strtoupper($value) : $fallback;

        $from = $date($request->query('from'), $defaults->from);
        $to = $date($request->query('to'), $defaults->to);

        if ($from > $to) {
            [$from, $to] = [$to, $from];
        }

        return new self(
            // An origin that is sent but empty means every depot. (Empty strings arrive as null.)
            $request->query->has('origin') ? $code($request->query('origin') ?? '', '') : $defaults->origin,
            // One place or several, comma separated: a hut looks after a few.
            implode(',', self::codes($request->query('destination'))),
            $from,
            $to,
        );
    }

    /**
     * @return list<string>
     */
    public function destinationCodes(): array
    {
        return self::codes($this->destination);
    }

    /**
     * @return list<string>
     */
    private static function codes(mixed $value): array
    {
        if (! is_string($value)) {
            return [];
        }

        $codes = array_map(fn (string $code): string => strtoupper(trim($code)), explode(',', $value));

        return array_values(array_unique(array_filter($codes, fn (string $code): bool => preg_match('/^[A-Z0-9]{1,10}$/', $code) === 1)));
    }

    /**
     * @return array{origin: string, destination: string, from: string, to: string}
     */
    public function toArray(): array
    {
        return ['origin' => $this->origin, 'destination' => $this->destination, 'from' => $this->from, 'to' => $this->to];
    }
}
