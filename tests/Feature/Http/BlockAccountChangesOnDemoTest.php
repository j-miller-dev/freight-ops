<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('blocks account, PIN and password changes on a demo deployment', function () {
    config(['freight.demo_data' => true]);
    $user = User::factory()->withPin('1234')->create();

    $this->actingAs($user)->put(route('pin.update'), [])->assertForbidden();
    $this->actingAs($user)->patch(route('profile.update'), [])->assertForbidden();
    $this->actingAs($user)->delete(route('profile.destroy'), [])->assertForbidden();
    $this->actingAs($user)->put(route('user-password.update'), [])->assertForbidden();
});

it('allows those same routes when it is not a demo deployment', function () {
    config(['freight.demo_data' => false]);
    $user = User::factory()->withPin('1234')->create();

    $this->actingAs($user)
        ->put(route('pin.update'), ['current_pin' => '1234', 'pin' => '4321', 'pin_confirmation' => '4321'])
        ->assertSessionHasNoErrors();
});

it('does not block operational routes on a demo deployment', function () {
    config(['freight.demo_data' => true]);

    // Wrong credentials, so this fails validation rather than succeeding -
    // the point is only that it gets past the guard instead of a 403.
    $response = $this->post(route('login.pin'), ['username' => 'nobody', 'pin' => '0000']);

    expect($response->status())->not->toBe(403);
});
