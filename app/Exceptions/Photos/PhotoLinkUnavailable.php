<?php

namespace App\Exceptions\Photos;

use RuntimeException;

/** A photo link that cannot take a photo right now, and the plain reason why. */
class PhotoLinkUnavailable extends RuntimeException
{
    private function __construct(
        public readonly string $reason,
        public readonly int $status,
        string $message,
    ) {
        parent::__construct($message);
    }

    public static function invalid(): self
    {
        return new self('invalid', 404, 'This photo link is not valid. Ask for a new code.');
    }

    public static function expired(): self
    {
        return new self('expired', 410, 'This photo link has expired. Ask for a new code.');
    }

    public static function full(): self
    {
        return new self('full', 409, 'This code has taken all the photos it allows. Ask for a new code.');
    }

    public static function forbidden(): self
    {
        return new self('forbidden', 403, 'You are not allowed to add photos here.');
    }
}
