<?php

namespace App\Support\Errors;

use Sentry\Event;

/** Last look at an error report before it leaves the server. */
final class ScrubErrorReport
{
    public static function handle(Event $event): Event
    {
        $request = $event->getRequest();

        // A photo link's token is the whole permission to use it.
        if (is_string($request['url'] ?? null)) {
            $request['url'] = preg_replace('#/p/[^/?]+#', '/p/[token]', $request['url']);
            $event->setRequest($request);
        }

        return $event;
    }
}
