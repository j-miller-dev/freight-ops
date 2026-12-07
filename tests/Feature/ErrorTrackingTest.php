<?php

use App\Support\Errors\ScrubErrorReport;
use Sentry\Event;
use Tests\TestCase;

uses(TestCase::class);

it('never sends request bodies or personal details with an error', function () {
    expect(config('sentry.max_request_body_size'))->toBe('none')
        ->and(config('sentry.send_default_pii'))->toBeFalse();
});

it('hides a photo link token from the reported address', function () {
    $event = Event::createEvent()->setRequest(['url' => 'https://example.test/p/s3cretT0ken/photo']);

    expect(ScrubErrorReport::handle($event)->getRequest()['url'])
        ->toBe('https://example.test/p/[token]/photo');
});
