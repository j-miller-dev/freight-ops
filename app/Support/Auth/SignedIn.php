<?php

namespace App\Support\Auth;

use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;

/**
 * The person making a request that sits behind the auth middleware.
 *
 * `$request->user()` is typed as possibly null, which is right for public
 * pages but means every signed-in controller would need its own null check.
 * Routes behind `auth` can never reach here signed out, so a missing user is
 * a wiring mistake and fails loudly instead of limping on.
 */
final class SignedIn
{
    public static function user(Request $request): User
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException;
        }

        return $user;
    }
}
