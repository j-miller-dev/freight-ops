<?php

use App\Models\Consignment;
use App\Models\HandlingUnit;
use App\Models\Manifest;
use App\Models\ManifestItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function dgMapManifest(string $status = 'open'): Manifest
{
    $manifest = Manifest::factory()->create(['status' => $status, 'trailer_type' => 'b_double']);
    $consignment = Consignment::factory()->create(['connote_number' => 'CN-'.fake()->unique()->numerify('########')]);
    $dg = HandlingUnit::factory()->for($consignment)->create(['dg_class' => '8', 'un_number' => 'UN1760', 'proper_shipping_name' => 'Corrosive liquid']);
    $plain = HandlingUnit::factory()->for($consignment)->create(['dg_class' => null]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $dg->getKey(), 'trailer_unit' => 2, 'trailer_row' => 3, 'trailer_side' => 'D', 'trailer_level' => 2]);
    ManifestItem::factory()->create(['manifest_id' => $manifest->getKey(), 'handling_unit_id' => $plain->getKey(), 'trailer_unit' => 1, 'trailer_row' => 1, 'trailer_side' => 'P', 'trailer_level' => 1]);

    return $manifest;
}

it('maps where the dangerous goods sit, unit by unit and side by side', function () {
    $manifest = dgMapManifest('closed');

    $this->actingAs(User::factory()->create())->get(route('loading.manifest.dg-map', $manifest))
        ->assertInertia(fn (Assert $page) => $page->component('loading/dg-map')
            ->where('map.dg_total', 1)
            ->where('map.dg_classes', ['8'])
            ->has('map.units', 2)
            ->where('map.units.1.cells.3-driver.0.dg_class', '8')
            ->where('map.units.1.cells.3-driver.0.level', 'top')
            ->where('map.units.0.cells.1-passenger.0.is_dg', false));
});

it('puts the map in the manifest pack, ready once the manifest is closed', function () {
    $scaler = User::factory()->scaler()->create();
    $open = dgMapManifest('open');
    $closed = dgMapManifest('closed');
    $find = fn (array $documents) => collect($documents)->firstWhere('key', 'dg_map');

    $this->actingAs($scaler)->get(route('admin.manifests.paperwork', $open))
        ->assertInertia(fn (Assert $page) => $page->where('paperwork.documents', fn ($documents) => $find($documents)['ready'] === false));
    $this->actingAs($scaler)->get(route('admin.manifests.paperwork', $closed))
        ->assertInertia(fn (Assert $page) => $page->where('paperwork.documents', fn ($documents) => $find($documents)['ready'] === true
            && str_ends_with($find($documents)['href'], '/dg-map')));
});
