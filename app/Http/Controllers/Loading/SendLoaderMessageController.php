<?php

namespace App\Http\Controllers\Loading;

use App\Enums\LoaderMessage;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\LoaderMessageSent;
use App\Support\Auth\SignedIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;

/**
 * Goes to the scalers who look after where this trailer is going. If none do,
 * it goes to supervisors and admins so it is never lost.
 */
class SendLoaderMessageController extends Controller
{
    public function __invoke(Request $request, Manifest $manifest): JsonResponse
    {
        Gate::authorize('load', $manifest);

        $validated = $request->validate([
            'message' => ['required', Rule::enum(LoaderMessage::class)],
        ]);

        $sender = SignedIn::user($request);
        $codes = $manifest->destinations()->pluck('depots.code')->all();
        $others = fn () => User::query()->whereKeyNot($sender->getKey());

        $recipients = $others()
            ->where('role', UserRole::Scaler->value)
            ->get()
            ->filter(fn (User $scaler): bool => ($scaler->area_codes ?? []) === []
                || array_intersect($scaler->area_codes ?? [], $codes) !== []);

        if ($recipients->isEmpty()) {
            $recipients = $others()->whereIn('role', [UserRole::Supervisor->value, UserRole::Admin->value])->get();
        }

        Notification::send($recipients, new LoaderMessageSent(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            trailerName: $manifest->trailer?->name,
            message: LoaderMessage::from($validated['message'])->label(),
            sentBy: $sender->name,
        ));

        return response()->json(['data' => ['notified' => $recipients->count()]], 201);
    }
}
