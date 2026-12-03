<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A demo visitor already has the published login, so Fortify's own
 * "confirm your current password" protects nothing here: they already know
 * it. This blocks the account/PIN/password settings this app defines its
 * own routes for, so the published demo login can't be changed or deleted
 * out from under the next visitor. Fortify's own two-factor and passkey
 * enrollment endpoints are not covered by this (see domain-decisions.md).
 */
class BlockAccountChangesOnDemo
{
    private const BLOCKED_ROUTES = [
        'pin.update',
        'profile.update',
        'profile.destroy',
        'user-password.update',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        abort_if(
            config('freight.demo_data') && in_array($request->route()?->getName(), self::BLOCKED_ROUTES, true),
            403,
            'This is a shared demo. Account and password settings cannot be changed here.',
        );

        return $next($request);
    }
}
