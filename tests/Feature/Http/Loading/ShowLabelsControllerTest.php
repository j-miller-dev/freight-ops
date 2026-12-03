<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('redirects a guest to login', function () {
    test()->get(route('loading.labels'))->assertRedirect(route('login'));
});

it('renders the page for any authenticated user', function () {
    test()->actingAs(User::factory()->create())
        ->get(route('loading.labels'))
        ->assertInertia(fn (Assert $page) => $page->component('loading/print-label'));
});
