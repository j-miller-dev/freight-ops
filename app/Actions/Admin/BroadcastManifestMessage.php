<?php

namespace App\Actions\Admin;

use App\Models\Manifest;
use App\Models\ManifestPresence;
use App\Models\User;
use App\Notifications\ManifestBroadcast;
use Illuminate\Support\Facades\Notification;

class BroadcastManifestMessage
{
    /**
     * Send a message to the loaders who have this trailer open right now.
     *
     * @return int how many loaders it went to
     */
    public function handle(Manifest $manifest, User $sender, string $message): int
    {
        $recipients = User::query()
            ->whereIn('id', ManifestPresence::query()
                ->where('manifest_id', $manifest->getKey())
                ->where('user_id', '!=', $sender->getKey())
                ->where('last_seen_at', '>=', now()->subSeconds(ManifestPresence::ACTIVE_FOR_SECONDS))
                ->select('user_id'))
            ->get();

        if ($recipients->isEmpty()) {
            return 0;
        }

        Notification::send($recipients, new ManifestBroadcast(
            manifestId: $manifest->getKey(),
            manifestNumber: $manifest->manifest_number,
            senderName: $sender->name,
            message: $message,
        ));

        return $recipients->count();
    }
}
