<?php

namespace App\Http\Middleware;

use App\Models\PhotoDropKey;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Lets a request through only with a live photo drop key as its bearer token. */
class AuthenticatePhotoDrop
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        $key = is_string($token) && $token !== '' ? PhotoDropKey::findActive($token) : null;

        if ($key === null) {
            return response()->json(['error' => ['code' => 'invalid_key', 'message' => 'This photo key is not valid.', 'details' => []]], 401);
        }

        // Once a minute is plenty to see that a computer is still sending.
        if ($key->last_used_at === null || $key->last_used_at->lt(now()->subMinute())) {
            $key->forceFill(['last_used_at' => now()])->save();
        }

        $request->attributes->set('photoDropKey', $key);

        return $next($request);
    }
}
