<?php

use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use App\Notifications\IbcNeedsEipSticker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

/** A pallet already scanned onto $manifest, as it would be when the loader taps the IBC button. */
function loadedPalletOn(Manifest $manifest): HandlingUnit
{
    $consignment = Consignment::factory()->create([
        'destination_depot_id' => Depot::factory(),
        'item_count' => 1,
        'sender_name' => 'Ixom',
    ]);
    $pallet = HandlingUnit::factory()->for($consignment)->create();
    ManifestItem::factory()->create([
        'manifest_id' => $manifest->getKey(),
        'handling_unit_id' => $pallet->getKey(),
    ]);

    return $pallet;
}

it('flags a loaded pallet as an IBC and tells scalers, supervisors and admins but not the loader', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $loader = User::factory()->create(['name' => 'Priya Loader']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $otherOperator = User::factory()->create();

    $this->actingAs($loader)
        ->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))
        ->assertOk()
        ->assertJsonPath('data.ibc', true)
        ->assertJsonPath('data.newly_flagged', true);

    expect($pallet->refresh()->ibc_flagged_at)->not->toBeNull()
        ->and($pallet->ibc_flagged_by)->toBe($loader->getKey());

    Notification::assertSentTo([$scaler, $supervisor, $admin], IbcNeedsEipSticker::class);
    Notification::assertNotSentTo([$loader, $otherOperator], IbcNeedsEipSticker::class);
});

it('does not notify again when the same pallet is flagged twice', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $loader = User::factory()->create();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($loader)->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertOk();
    $this->actingAs($loader)
        ->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))
        ->assertOk()
        ->assertJsonPath('data.newly_flagged', false);

    expect($scaler->notifications()->where('type', IbcNeedsEipSticker::class)->count())->toBe(1);
});

it('carries the connote, sender and manifest on the notification', function () {
    $manifest = Manifest::factory()->create(['manifest_number' => 'MEL-SYD-261205-1']);
    $pallet = loadedPalletOn($manifest);
    $scaler = User::factory()->scaler()->create();

    $this->actingAs(User::factory()->create(['name' => 'Priya Loader']))
        ->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))
        ->assertOk();

    $data = $scaler->notifications()->where('type', IbcNeedsEipSticker::class)->sole()->data;

    expect($data['sender_name'])->toBe('Ixom')
        ->and($data['manifest_number'])->toBe('MEL-SYD-261205-1')
        ->and($data['manifest_id'])->toBe($manifest->getKey())
        ->and($data['flagged_by'])->toBe('Priya Loader');
});

it('refuses a pallet that is not on this trailer', function () {
    Notification::fake();
    $manifest = Manifest::factory()->create();
    $other = Manifest::factory()->create();
    $pallet = loadedPalletOn($other);

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'handling_unit_not_on_manifest');

    expect($pallet->refresh()->ibc_flagged_at)->toBeNull();
    Notification::assertNothingSent();
});

it('refuses a pallet that has not been loaded at all', function () {
    $manifest = Manifest::factory()->create();
    $pallet = HandlingUnit::factory()->create();

    $this->actingAs(User::factory()->create())
        ->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))
        ->assertStatus(409);
});

it('requires a signed-in user', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);

    $this->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertUnauthorized();
});

it('lets a loader take the IBC flag back and removes the unread scaler alert', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $loader = User::factory()->create();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($loader)->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertOk();
    expect($scaler->notifications()->where('type', IbcNeedsEipSticker::class)->count())->toBe(1);

    $this->actingAs($loader)
        ->deleteJson(route('loading.manifest.ibc.clear', [$manifest, $pallet]))
        ->assertOk()
        ->assertJsonPath('data.ibc', false)
        ->assertJsonPath('data.cleared', true);

    expect($pallet->refresh()->ibc_flagged_at)->toBeNull()
        ->and($pallet->ibc_flagged_by)->toBeNull()
        ->and($scaler->notifications()->where('type', IbcNeedsEipSticker::class)->count())->toBe(0);
});

it('keeps an IBC alert a scaler has already read when the flag is cleared', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $loader = User::factory()->create();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($loader)->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertOk();
    $scaler->notifications()->first()->markAsRead();

    $this->actingAs($loader)->deleteJson(route('loading.manifest.ibc.clear', [$manifest, $pallet]))->assertOk();

    expect($scaler->notifications()->where('type', IbcNeedsEipSticker::class)->count())->toBe(1);
});

it('reports nothing cleared when the pallet was never flagged', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);

    $this->actingAs(User::factory()->create())
        ->deleteJson(route('loading.manifest.ibc.clear', [$manifest, $pallet]))
        ->assertOk()
        ->assertJsonPath('data.cleared', false);
});

it('gives the scaler the dangerous goods details the EIP sticker needs', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $pallet->forceFill(['dg_class' => '8', 'un_number' => 'UN1760', 'proper_shipping_name' => 'Corrosive liquid, n.o.s.'])->save();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs(User::factory()->create())->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertOk();

    $data = $scaler->notifications()->where('type', IbcNeedsEipSticker::class)->firstOrFail()->data;

    expect($data['dg_class'])->toBe('8')
        ->and($data['un_number'])->toBe('UN1760')
        ->and($data['proper_shipping_name'])->toBe('Corrosive liquid, n.o.s.');
});

it('says there is no dangerous goods on record when an IBC is not a DG pallet', function () {
    $manifest = Manifest::factory()->create();
    $pallet = loadedPalletOn($manifest);
    $scaler = User::factory()->scaler()->create();

    $this->actingAs(User::factory()->create())->postJson(route('loading.manifest.ibc', [$manifest, $pallet]))->assertOk();

    expect($scaler->notifications()->where('type', IbcNeedsEipSticker::class)->firstOrFail()->data['dg_class'])->toBeNull();
});
