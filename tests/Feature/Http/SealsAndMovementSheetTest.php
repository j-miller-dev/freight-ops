<?php

use App\Enums\TrailerType;
use App\Models\Consignment;
use App\Models\Depot;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\ManifestSeal;
use App\Models\Trailer;
use App\Models\User;
use App\Support\Loading\SealBatches;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function sealManifest(string $type = 'b_double', string $number = 'MEL-ADL-261207-1'): Manifest
{
    $manifest = Manifest::factory()->create([
        'manifest_number' => $number,
        'service_date' => '2026-12-07',
        'trailer_type' => $type,
        'departs_at' => null,
        'status' => 'open',
    ]);
    $manifest->destinations()->attach(Depot::factory()->create(), ['is_primary' => true]);

    return $manifest;
}

it('keeps the width and leading zeros of the typed start number', function () {
    $batches = new SealBatches;

    expect($batches->parse('079985'))->toBe(['', 79985, 6])
        ->and($batches->format('', 79999, 6))->toBe('079999')
        ->and($batches->format('', 80000, 6))->toBe('080000')
        ->and($batches->parse('AB12'))->toBe(['AB', 12, 2]);
    expect(fn () => $batches->parse('no digits'))->toThrow(InvalidArgumentException::class);
});

it('gives each trailer on the day its run: three a side on each unit', function () {
    $scaler = User::factory()->scaler()->create();
    $double = sealManifest('b_double', 'M-1');
    $triple = sealManifest('b_triple', 'M-2');

    $this->actingAs($scaler)
        ->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '079985', 'per_side' => 3])
        ->assertRedirect();

    expect($double->seals()->count())->toBe(12)
        ->and($triple->seals()->count())->toBe(18)
        ->and($double->seals()->orderBy('number')->first()->number)->toBe('079985')
        ->and($triple->seals()->orderByDesc('number')->first()->number)->toBe('080014');

    $sheet = (new SealBatches)->rangeLabel($double->seals()->get());
    expect($sheet)->toBe('079985 - 079996');
});

it('leaves a trailer that already has seals alone and carries on from the number given', function () {
    $scaler = User::factory()->scaler()->create();
    $first = sealManifest('b_double', 'M-1');
    $this->actingAs($scaler)->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '100', 'per_side' => 3]);
    $second = sealManifest('b_double', 'M-2');

    $this->actingAs($scaler)->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '200', 'per_side' => 3]);

    expect($first->seals()->orderBy('number')->first()->number)->toBe('100')
        ->and($second->seals()->orderBy('number')->first()->number)->toBe('200');
});

it('rejects a start number with no digits, and anyone who is not a scaler', function () {
    sealManifest();

    $this->actingAs(User::factory()->scaler()->create())
        ->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => 'abc', 'per_side' => 3])
        ->assertSessionHasErrors('start');

    $this->actingAs(User::factory()->create())
        ->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '100', 'per_side' => 3])
        ->assertForbidden();
});

it('lets a scaler fix a seal and clear a trailer\'s seals', function () {
    $scaler = User::factory()->scaler()->create();
    $manifest = sealManifest();
    $this->actingAs($scaler)->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '100', 'per_side' => 3]);
    $seal = ManifestSeal::query()->where('manifest_id', $manifest->getKey())->orderBy('number')->firstOrFail();

    $this->actingAs($scaler)->patchJson(route('admin.seals.update', $seal), ['number' => '999'])->assertOk();
    expect($seal->refresh()->number)->toBe('999');

    $this->actingAs($scaler)->delete(route('admin.seals.clear', $manifest))->assertRedirect();
    expect($manifest->seals()->count())->toBe(0);
});

it('fills the movement sheet from the manifest, with seals and dangerous goods answers', function () {
    $scaler = User::factory()->scaler()->create();
    $origin = Depot::factory()->create(['code' => 'MEL']);
    $adl = Depot::factory()->create(['code' => 'ADL']);
    $trailer = Trailer::factory()->create(['registration' => 'W42163', 'owner' => 'contractor', 'operator_name' => 'Malwa Tow']);
    $manifest = Manifest::factory()->create([
        'depot_id' => $origin->getKey(), 'trailer_id' => $trailer->getKey(), 'manifest_number' => 'MEL-ADL-261207-1',
        'service_date' => '2026-12-07', 'trailer_type' => TrailerType::BDouble, 'driver_name' => 'Sam Driver', 'status' => 'open', 'trailer_registration_b' => 'W42164',
    ]);
    $manifest->destinations()->attach($adl, ['is_primary' => true]);
    $manifest->equipment()->create(['item' => 'angles', 'quantity' => 4]);
    $manifest->equipment()->create(['item' => 'blue_pallets', 'quantity' => 2]);
    $pallet = HandlingUnit::factory()->for(Consignment::factory()->create())->create(['dg_class' => '8']);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $pallet->getKey()]);
    $this->actingAs($scaler)->post(route('admin.seals.store'), ['date' => '2026-12-07', 'start' => '079985', 'per_side' => 3]);

    $this->actingAs($scaler)->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('sheet.auto.origin', 'MEL')
            ->where('sheet.auto.destination', 'ADL')
            ->where('sheet.auto.carrier', 'Malwa Tow')
            ->where('sheet.auto.driver', 'Sam Driver')
            ->where('sheet.auto.rego_a', 'W42163')
            ->where('sheet.auto.rego_b', 'W42164')
            ->where('sheet.auto.manifest_no', 'MEL-ADL-261207-1')
            ->where('sheet.auto.depart_date', '7/12/26')
            ->where('sheet.auto.seal_numbers', '079985 - 079996')
            ->where('sheet.auto.eq_out_angles', '4')
            ->where('sheet.auto.pal_out_dunnage_chep', '2')
            ->where('sheet.auto.c_dg_checklist', 'Y')
            ->where('sheet.auto.d_dg_envelope', 'Y')
            ->where('sheet.pallets_loaded', 1)
            ->has('sheet.seals', 12)
            ->where('canEdit', true));
});

it('answers N/A for the dangerous goods rows when none are on board', function () {
    $manifest = sealManifest();

    $this->actingAs(User::factory()->create())->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page
            ->where('sheet.auto.c_dg_checklist', 'NA')
            ->where('canEdit', false));
});

it('lets a scaler change any field and put the app\'s figure back, and nobody else', function () {
    $manifest = sealManifest();
    $url = route('loading.manifest.movement-sheet.update', $manifest);

    $this->actingAs(User::factory()->create())->putJson($url, ['data' => ['driver' => 'X']])->assertForbidden();

    $scaler = User::factory()->scaler()->create();
    $this->actingAs($scaler)->putJson($url, ['data' => ['driver' => 'Sam', 'weighbridge' => '38200', 'c_safe_to_travel' => 'Y']])->assertOk();
    $this->actingAs($scaler)->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page->where('sheet.saved.driver', 'Sam')->where('sheet.saved.weighbridge', '38200'));

    $this->actingAs($scaler)->putJson($url, ['data' => ['driver' => null]])->assertOk();
    $this->actingAs($scaler)->get(route('loading.manifest.movement-summary', $manifest))
        ->assertInertia(fn (Assert $page) => $page->missing('sheet.saved.driver')->where('sheet.saved.weighbridge', '38200'));

    $this->actingAs($scaler)->putJson($url, ['data' => ['not_a_field' => 'x']])->assertUnprocessable();
});

it('stores the second trailer rego on the manifest, not just the sheet', function () {
    $manifest = sealManifest();
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)->putJson(route('loading.manifest.movement-sheet.update', $manifest), ['data' => ['rego_b' => ' W42164 ']])->assertOk();

    expect($manifest->refresh()->trailer_registration_b)->toBe('W42164');
});
