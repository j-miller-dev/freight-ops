<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A demo visitor already has the published login, so Fortify's own
 * "confirm your current password" protects nothing here: they already know
 * it. This blocks the account/PIN/password settings, plus two-factor and
 * passkey enrolment (route names from Fortify and laravel/passkeys), so the
 * published demo login can't be changed, deleted or locked out from under
 * the next visitor.
 */
class BlockAccountChangesOnDemo
{
    private const BLOCKED_ROUTES = [
        'pin.update',
        'profile.update',
        'profile.destroy',
        'user-password.update',
        'two-factor.enable',
        'two-factor.confirm',
        'passkey.registration-options',
        'passkey.store',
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
