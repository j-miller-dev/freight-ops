<?php

namespace App\Console\Commands;

use App\Models\PhotoDropKey;
use Illuminate\Console\Command;

class PhotoDropKeyCommand extends Command
{
    protected $signature = 'photo-drop:key {name : Which computer this is for, e.g. "Melbourne dock office"} {--revoke : Stop this computer sending photos}';

    protected $description = 'Make a key for a depot computer\'s photo helper, or revoke one';

    public function handle(): int
    {
        $name = $this->argument('name');
        $name = is_string($name) ? $name : '';

        if ($this->option('revoke')) {
            $key = PhotoDropKey::query()->where('name', $name)->whereNull('revoked_at')->first();

            if ($key === null) {
                $this->error("No live key called \"{$name}\".");

                return self::FAILURE;
            }

            $key->forceFill(['revoked_at' => now()])->save();
            $this->info("Revoked the key for \"{$name}\".");

            return self::SUCCESS;
        }

        if (PhotoDropKey::query()->where('name', $name)->exists()) {
            $this->error("A key called \"{$name}\" already exists. Revoke it first or choose another name.");

            return self::FAILURE;
        }

        [, $token] = PhotoDropKey::issue($name);

        $this->info("Key for \"{$name}\" (shown once, copy it now):");
        $this->line($token);

        return self::SUCCESS;
    }
}
