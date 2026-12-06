<?php

use App\Models\Manifest;
use App\Models\User;
use App\Notifications\UnscannableFreightReported;
use App\Support\Loading\LoadingChecklistItems;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('tells the scalers when freight cannot be scanned, and where to put it', function () {
    Notification::fake();
    $scaler = User::factory()->scaler()->create();
    $loader = User::factory()->create();
    $manifest = Manifest::factory()->create();

    $this->actingAs($loader)
        ->postJson(route('loading.manifest.unscannable-freight', $manifest), ['reason' => 'label_damaged', 'description' => 'Wet pallet, Kirby'])
        ->assertCreated()
        ->assertJsonPath('data.instruction', 'Place it at the nearest hut and tell your supervisor.')
        ->assertJsonPath('data.notified', 1);

    Notification::assertSentTo($scaler, UnscannableFreightReported::class, fn ($notification) => $notification->toArray($scaler)['reason'] === 'Label damaged or unreadable'
        && $notification->toArray($scaler)['manifest_number'] === $manifest->manifest_number);
});

it('rejects an unknown reason and a guest', function () {
    $manifest = Manifest::factory()->create();

    $this->postJson(route('loading.manifest.unscannable-freight', $manifest), ['reason' => 'label_damaged'])->assertUnauthorized();
    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.unscannable-freight', $manifest), ['reason' => 'nonsense'])
        ->assertUnprocessable();
});

it('starts freezer, container, twist lock and heavy freight items as not applicable', function () {
    $items = collect(LoadingChecklistItems::groups())->flatMap(fn (array $group) => $group['items'])->keyBy('key');

    expect($items['reefer_fuel']['na_by_default'])->toBeTrue()
        ->and($items['container_doors']['na_by_default'])->toBeTrue()
        ->and($items['twist_locks_available']['na_by_default'])->toBeTrue()
        ->and($items['chains_used']['na_by_default'])->toBeTrue()
        ->and($items['load_positioned']['na_by_default'])->toBeFalse();
});
