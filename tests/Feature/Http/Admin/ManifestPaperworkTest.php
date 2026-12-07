<?php

use App\Models\Manifest;
use App\Models\User;
use App\Notifications\ManifestPaperworkSent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

it('refuses to send the paperwork for a manifest that is still open', function () {
    $manifest = Manifest::factory()->create(['status' => 'open']);

    $this->actingAs(User::factory()->scaler()->create())
        ->postJson(route('admin.manifests.paperwork.send', $manifest))
        ->assertStatus(409)
        ->assertJsonPath('error.code', 'manifest_not_closed');

    expect($manifest->refresh()->paperwork_sent_at)->toBeNull();
});

it('stamps a closed manifest as sent and tells supervisors and admins but not the sender', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed']);
    $scaler = User::factory()->scaler()->create();
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $admin = User::factory()->create(['role' => 'admin']);
    $otherScaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)
        ->postJson(route('admin.manifests.paperwork.send', $manifest))
        ->assertOk()
        ->assertJsonPath('data.sent.by', $scaler->name);

    $manifest->refresh();
    expect($manifest->paperwork_sent_at)->not->toBeNull()
        ->and($manifest->paperwork_sent_by)->toBe($scaler->getKey())
        ->and($supervisor->notifications()->where('type', ManifestPaperworkSent::class)->count())->toBe(1)
        ->and($admin->notifications()->where('type', ManifestPaperworkSent::class)->count())->toBe(1)
        ->and($scaler->notifications()->count())->toBe(0)
        ->and($otherScaler->notifications()->count())->toBe(0);
});

it('lets the paperwork be sent again', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed']);
    $supervisor = User::factory()->create(['role' => 'supervisor']);
    $scaler = User::factory()->scaler()->create();

    $this->actingAs($scaler)->postJson(route('admin.manifests.paperwork.send', $manifest))->assertOk();
    $this->actingAs($scaler)->postJson(route('admin.manifests.paperwork.send', $manifest))->assertOk();

    expect($supervisor->notifications()->where('type', ManifestPaperworkSent::class)->count())->toBe(2);
});

it('lists what is ready and what is missing on the admin manifest page', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed']);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.manifests.show', $manifest))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('paperwork.closed', true)
            ->where('paperwork.ready', false)
            ->where('paperwork.sent', null)
            ->where('paperwork.documents.0.key', 'movement_summary')
            ->where('paperwork.documents.0.ready', true)
            ->where('paperwork.documents.1.key', 'load_restraint')
            ->where('paperwork.documents.1.ready', false));
});

it('shows the printable packet to a scaler and keeps loaders out', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed']);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.manifests.paperwork', $manifest))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/paperwork'));

    $this->actingAs(User::factory()->create())
        ->get(route('admin.manifests.paperwork', $manifest))
        ->assertForbidden();
});

it('carries every sheet of the pack: movement sheet, checklist and DG map', function () {
    $manifest = Manifest::factory()->create(['status' => 'closed']);

    $this->actingAs(User::factory()->scaler()->create())
        ->get(route('admin.manifests.paperwork', $manifest))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/paperwork')
            ->has('sheet.auto')
            ->has('map.units')
            ->has('checklist.groups')
            ->where('checklist.submission', null));
});
