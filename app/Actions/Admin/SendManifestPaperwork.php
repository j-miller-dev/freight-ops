<?php

namespace App\Actions\Admin;

use App\Enums\UserRole;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\ManifestPaperworkSent;
use App\Support\Loading\ManifestPaperwork;
use Illuminate\Support\Facades\Notification;

/**
 * The scaler's "send it to the office": stamps the manifest and tells the
 * office the packet is ready to print and file, so nobody walks it across.
 * Sending again simply re-sends (a corrected form, a missed page).
 */
class SendManifestPaperwork
{
    public function __construct(private readonly ManifestPaperwork $paperwork) {}

    public function handle(Manifest $manifest, User $sender): void
    {
        $manifest->loadMissing('trailer');

        $complete = $this->paperwork->for($manifest)['ready'];

        $manifest->paperwork_sent_at = now();
        $manifest->paperwork_sent_by = $sender->getKey();
        $manifest->save();

        $office = User::query()
            ->whereIn('role', [UserRole::Supervisor->value, UserRole::Admin->value])
            ->whereKeyNot($sender->getKey())
            ->get();

        Notification::send($office, new ManifestPaperworkSent(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            trailerName: $manifest->trailer?->name,
            sentBy: $sender->name,
            complete: $complete,
        ));
    }
}
