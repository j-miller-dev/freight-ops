<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('serves the public overview page without signing in', function () {
    $this->get(route('overview'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('overview'));
});

it('puts link preview tags in the server HTML so a shared link shows a title, summary and picture', function () {
    $this->get(route('overview'))
        ->assertOk()
        ->assertSee('<meta property="og:title" content="freightOps: paperless freight operations">', false)
        ->assertSee('property="og:description"', false)
        ->assertSee('<meta property="og:image" content="'.url('/landing/preview.jpg').'">', false)
        ->assertSee('name="twitter:card" content="summary_large_image"', false);

    expect(public_path('landing/preview.jpg'))->toBeFile();
});

it('leaves the preview tags off the rest of the app', function () {
    $this->get(route('login'))->assertOk()->assertDontSee('og:title', false);
});

it('serves the public tech page without signing in, with its own preview tags', function () {
    $this->get(route('tech'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('tech'))
        ->assertSee('<meta property="og:title" content="freightOps: how it is built">', false);
});
