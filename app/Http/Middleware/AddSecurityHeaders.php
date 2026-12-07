<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cheap browser protections on every response.
 *
 * Deliberately no Content-Security-Policy: Inertia and Vite put inline
 * scripts and styles on the page, so a policy strict enough to matter needs
 * nonces and careful testing; a loose one gives a false sense of safety.
 */
class AddSecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $headers = [
            // Do not guess a file's type: an uploaded image is never run as a script.
            'X-Content-Type-Options' => 'nosniff',
            // Only this site may frame it. The operator demo frames the app inside itself.
            'X-Frame-Options' => 'SAMEORIGIN',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            // The barcode scanner uses the camera on this site only.
            'Permissions-Policy' => 'camera=(self), microphone=(), geolocation=(), payment=()',
        ];

        // Tell browsers to stay on https. Sending it over plain http is ignored, so only do it over https.
        if ($request->isSecure()) {
            $headers['Strict-Transport-Security'] = 'max-age=15552000';
        }

        foreach ($headers as $name => $value) {
            if (! $response->headers->has($name)) {
                $response->headers->set($name, $value);
            }
        }

        return $response;
    }
}
