<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('serves the public overview page without signing in', function () {
    $this->get(route('overview'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('overview'));
});
