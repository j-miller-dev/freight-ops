<?php

namespace App\Actions\Loading;

use App\Models\Manifest;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** A scaler puts a closed manifest back to open, for whatever reason it needs to carry on. */
class ReopenManifest
{
    public function handle(Manifest $manifest, User $reopenedBy): Manifest
    {
        return DB::transaction(function () use ($manifest, $reopenedBy): Manifest {
            $locked = Manifest::query()->whereKey($manifest->getKey())->lockForUpdate()->firstOrFail();

            // Already open: nothing to do, so a double tap is harmless.
            if ($locked->status !== 'closed') {
                return $locked;
            }

            /** @var array<string, mixed> $summary */
            $summary = is_array($locked->close_summary) ? $locked->close_summary : [];
            $summary['reopened_at'] = now()->toISOString();
            $summary['reopened_by'] = $reopenedBy->name;

            $locked->forceFill([
                'status' => 'open',
                'closed_at' => null,
                'closed_by' => null,
                'close_summary' => $summary,
            ])->save();

            return $locked;
        });
    }
}
