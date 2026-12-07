<?php

use App\Support\Errors\ScrubErrorReport;

/*
 * Error tracking. Does nothing until SENTRY_LARAVEL_DSN is set. Only the keys
 * that differ from the package defaults are here; the rest are merged in.
 */
return [
    'dsn' => env('SENTRY_LARAVEL_DSN'),

    // Request bodies carry PINs, signatures and photos: never send them.
    'max_request_body_size' => 'none',

    // No names, IP addresses or cookies.
    'send_default_pii' => false,

    // A class method, not a closure, so `config:cache` still works.
    'before_send' => [ScrubErrorReport::class, 'handle'],
];
