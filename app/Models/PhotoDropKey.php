<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Lets one depot computer's photo helper send photos in. The key itself is
 * shown once when made; only its hash is stored.
 *
 * @property string $name
 * @property CarbonInterface|null $last_used_at
 * @property CarbonInterface|null $revoked_at
 */
class PhotoDropKey extends Model
{
    use HasUuids;

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /** @return array{0: self, 1: string} the stored key and the plain token, shown once */
    public static function issue(string $name): array
    {
        $token = 'fdp_'.Str::random(40);

        $key = new self;
        $key->name = $name;
        $key->token_hash = self::hashToken($token);
        $key->save();

        return [$key, $token];
    }

    public static function findActive(string $token): ?self
    {
        return self::query()
            ->where('token_hash', self::hashToken($token))
            ->whereNull('revoked_at')
            ->first();
    }

    protected function casts(): array
    {
        return [
            'last_used_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }
}
