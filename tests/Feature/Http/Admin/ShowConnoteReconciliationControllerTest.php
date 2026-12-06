<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('redirects a guest to login', function () {
    test()->get(route('admin.connotes'))->assertRedirect(route('login'));
});

it('forbids an operator', function () {
    test()->actingAs(User::factory()->create())
        ->get(route('admin.connotes'))
        ->assertForbidden();
});

it('renders the page for a scaler, supervisor and admin', function () {
    foreach (['scaler', 'supervisor', 'admin'] as $role) {
        test()->actingAs(User::factory()->create(['role' => $role]))
            ->get(route('admin.connotes'))
            ->assertInertia(fn (Assert $page) => $page->component('admin/connotes'));
    }
});
