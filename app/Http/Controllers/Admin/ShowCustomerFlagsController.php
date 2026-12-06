<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CustomerFlagLevel;
use App\Http\Controllers\Controller;
use App\Models\Consignment;
use App\Models\CustomerFlag;
use App\Support\Priority\CustomerFlags;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/** Where an admin gives a customer a priority flag, or marks their stock freight as able to wait. */
class ShowCustomerFlagsController extends Controller
{
    public function __invoke(Request $request, CustomerFlags $customerFlags): Response
    {
        Gate::authorize('manageCustomerFlags');

        $flags = [];

        foreach (CustomerFlag::query()->orderBy('sender_name')->get() as $flag) {
            $flags[] = [
                'id' => $flag->getKey(),
                'sender_name' => $flag->sender_name,
                'level' => $flag->level->value,
                'can_wait_days' => $flag->can_wait_days,
                'overdue_after_hours' => $flag->overdue_after_hours,
                'note' => $flag->note,
                'overdue_after_minutes' => $customerFlags->overdueAfterMinutes($flag),
            ];
        }

        // Customers whose freight came in lately, busiest first, so a new one is a tap away.
        $flagged = array_map(fn (array $flag): string => mb_strtolower($flag['sender_name']), $flags);
        $recent = Consignment::query()
            ->whereNotNull('sender_name')
            ->where('created_at', '>=', now()->subDays(30))
            ->selectRaw('sender_name, count(*) as consignments')
            ->groupBy('sender_name')
            ->orderByDesc('consignments')
            ->limit(60)
            ->get()
            ->reject(fn ($row): bool => in_array(mb_strtolower((string) $row->sender_name), $flagged, true))
            ->map(fn ($row): array => ['sender_name' => (string) $row->sender_name, 'consignments' => (int) $row->getAttribute('consignments')])
            ->take(20)
            ->values()
            ->all();

        return Inertia::render('admin/flags', [
            'flags' => $flags,
            'recent_senders' => $recent,
            'levels' => array_map(fn (CustomerFlagLevel $level): array => ['value' => $level->value, 'label' => $level->label()], CustomerFlagLevel::cases()),
            'status' => $request->session()->get('status'),
            'defaults' => [
                'priority' => (int) config('freight.overdue_after_hours.priority'),
                'standard' => (int) config('freight.overdue_after_hours.standard'),
                'can_wait' => (int) config('freight.overdue_after_hours.can_wait'),
            ],
        ]);
    }
}
