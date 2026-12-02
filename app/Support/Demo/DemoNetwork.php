<?php

namespace App\Support\Demo;

use Carbon\CarbonInterface;
use Random\Engine\Mt19937;
use Random\Randomizer;

/**
 * The fictional network a demo deployment runs: where freight goes, how many
 * trailers each place gets on a normal day, and which places share a trailer.
 */
final class DemoNetwork
{
    /**
     * code => [name, timezone, bay number]. Every place has its own bay at the
     * home depot, named code + number (SYD02, BAL17).
     *
     * @var array<string, array{0: string, 1: string, 2: string}>
     */
    public const DEPOTS = [
        'SYD' => ['Sydney', 'Australia/Sydney', '02'],
        'BNE' => ['Brisbane', 'Australia/Brisbane', '03'],
        'ADL' => ['Adelaide', 'Australia/Adelaide', '04'],
        'PER' => ['Perth', 'Australia/Perth', '05'],
        'HBA' => ['Hobart', 'Australia/Hobart', '06'],
        'LST' => ['Launceston', 'Australia/Hobart', '07'],
        'NCL' => ['Newcastle', 'Australia/Sydney', '08'],
        'GLD' => ['Gold Coast', 'Australia/Brisbane', '09'],
        'CBR' => ['Canberra', 'Australia/Sydney', '10'],
        'WGA' => ['Wagga Wagga', 'Australia/Sydney', '11'],
        'TSV' => ['Townsville', 'Australia/Brisbane', '12'],
        'ROK' => ['Rockhampton', 'Australia/Brisbane', '13'],
        'MKY' => ['Mackay', 'Australia/Brisbane', '14'],
        'DWN' => ['Darwin', 'Australia/Darwin', '15'],
        'BEN' => ['Bendigo', 'Australia/Melbourne', '16'],
        'BAL' => ['Ballarat', 'Australia/Melbourne', '17'],
        'ALB' => ['Albury', 'Australia/Sydney', '18'],
        'WOD' => ['Wodonga', 'Australia/Melbourne', '19'],
        'WBL' => ['Warrnambool', 'Australia/Melbourne', '20'],
        'GEE' => ['Geelong', 'Australia/Melbourne', '21'],
        'SHP' => ['Shepparton', 'Australia/Melbourne', '22'],
        'TRG' => ['Traralgon', 'Australia/Melbourne', '23'],
        'MIL' => ['Mildura', 'Australia/Melbourne', '24'],
    ];

    /**
     * Trailers per normal day, as the numbers a day may be (picked at random,
     * so repeats make a number likelier). Places in one group share a trailer.
     *
     * @var list<array{0: list<string>, 1: list<int>}>
     */
    private const WEEKDAY = [
        [['SYD'], [6, 7, 8, 9, 10]],
        [['ADL'], [5, 6, 7]],
        [['BNE'], [4, 5, 6]],
        [['PER'], [2]],
        [['HBA'], [1, 1, 2]],
        [['LST'], [1]],
        [['NCL'], [1, 1, 2]],
        [['GLD'], [1, 1, 2]],
        [['CBR', 'WGA'], [1, 1, 1, 2]],
        [['TSV'], [1]],
        [['ROK', 'MKY'], [1]],
        [['DWN'], [1]],
        [['BEN'], [1, 1, 1, 2]],
        [['BAL'], [1, 1, 1, 2]],
        [['ALB', 'WOD'], [1]],
        [['WBL'], [1]],
        [['GEE'], [1, 1, 1, 2]],
        [['SHP'], [1]],
        [['TRG'], [1]],
        [['MIL'], [1]],
    ];

    /** A few cities with a couple of trailers each, so a weekend tester has something. */
    private const WEEKEND = ['SYD' => 2, 'BNE' => 2];

    /** Places that get more freight to play with. */
    private const BUSY = ['SYD', 'BNE', 'ADL', 'PER'];

    /**
     * The trailers for a day. The same day always gives the same answer.
     *
     * @return list<array{primary: string, destinations: list<string>, number: int}>
     */
    public static function plan(CarbonInterface $localDay): array
    {
        $random = new Randomizer(new Mt19937(crc32($localDay->toDateString())));
        $weekend = $localDay->isWeekend();
        $plan = [];

        foreach (self::WEEKDAY as [$destinations, $counts]) {
            $primary = $destinations[0];
            $count = $weekend
                ? (self::WEEKEND[$primary] ?? 0)
                : $counts[$random->getInt(0, count($counts) - 1)];

            // Drawn either way so a weekday's numbers do not depend on the weekend rule.
            for ($number = 1; $number <= $count; $number++) {
                $plan[] = ['primary' => $primary, 'destinations' => $destinations, 'number' => $number];
            }
        }

        return $plan;
    }

    /** How many unplaced pallets to keep on hand for a place. */
    public static function freightTarget(string $code): int
    {
        return in_array($code, self::BUSY, true) ? 10 : 3;
    }
}
