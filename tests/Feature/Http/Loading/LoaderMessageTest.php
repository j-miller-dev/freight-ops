<?php

use App\Models\Depot;
use App\Models\Manifest;
use App\Models\User;
use App\Notifications\LoaderMessageSent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function sydneyTrailer(): Manifest
{
    $manifest = Manifest::factory()->create();
    $manifest->destinations()->attach(Depot::factory()->create(['code' => 'SYD'])->getKey(), ['is_primary' => true]);

    return $manifest;
}

it('tells the scalers who look after where the trailer is going', function () {
    Notification::fake();
    $manifest = sydneyTrailer();
    $mine = User::factory()->scaler()->create(['area_codes' => ['SYD']]);
    $other = User::factory()->scaler()->create(['area_codes' => ['ADL']]);
    $supervisor = User::factory()->create(['role' => 'supervisor']);

    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('loading.manifest.message', $manifest), ['message' => 'ibcs_loaded'])
        ->assertCreated()
        ->assertJsonPath('data.notified', 1);

    Notification::assertSentTo($mine, LoaderMessageSent::class);
    Notification::assertNotSentTo([$other, $supervisor], LoaderMessageSent::class);
});

it('goes to a supervisor when no scaler looks after that place', function () {
    Notification::fake();
    $manifest = sydneyTrailer();
    $supervisor = User::factory()->create(['role' => 'supervisor']);

    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('loading.manifest.message', $manifest), ['message' => 'need_scaler'])
        ->assertCreated();

    Notification::assertSentTo($supervisor, LoaderMessageSent::class);
});

it('tells the scaler a pallet has been dropped off for a new label', function () {
    Notification::fake();
    $manifest = sydneyTrailer();
    $scaler = User::factory()->scaler()->create(['area_codes' => ['SYD']]);

    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('loading.manifest.message', $manifest), ['message' => 'label_reprint'])
        ->assertCreated();

    Notification::assertSentTo(
        $scaler,
        LoaderMessageSent::class,
        fn (LoaderMessageSent $sent): bool => $sent->toArray($scaler)['message'] === 'Pallet dropped off for label reprint',
    );
});

it('only sends the listed messages', function () {
    $this->actingAs(User::factory()->create(['role' => 'operator']))
        ->postJson(route('loading.manifest.message', sydneyTrailer()), ['message' => 'hello'])
        ->assertUnprocessable();
});
