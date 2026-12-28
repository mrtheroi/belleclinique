<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClinicalHistory;
use App\Models\Consent;
use App\Models\User;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use App\Modules\Clients\Enums\ConsentKind;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
});

function signedConsent(Client $client, User $user, ConsentKind $kind): void
{
    (new Consent)->forceFill([
        'client_id' => $client->id, 'kind' => $kind, 'title' => 'x', 'text' => 'x', 'signature' => 'x', 'captured_by_id' => $user->id, 'signed_at' => now(),
    ])->save();
}

it('says how far the history of each patient went and whether the photographs consent is signed', function (): void {
    $this->actingAs($this->admin);
    $ana = Client::factory()->create(['name' => 'Ana']);
    $berta = Client::factory()->create(['name' => 'Berta']);
    $carla = Client::factory()->create(['name' => 'Carla']);
    ClinicalHistory::factory()->for($berta)->create();
    ClinicalHistory::factory()->for($carla)->create(['status' => ClinicalHistoryStatus::Complete]);
    signedConsent($berta, $this->admin, ConsentKind::Procedure);
    signedConsent($carla, $this->admin, ConsentKind::Photos);

    $listed = collect($this->getJson('/api/clients')->assertOk()->json('data'))->pluck('attributes');
    expect($listed->pluck('clinical_history_status')->all())->toBe([null, 'draft', 'complete'])
        ->and($listed->pluck('photos_consent_signed')->all())->toBe([false, false, true]);

    $this->getJson("/api/clients/{$carla->id}")->assertOk()
        ->assertJsonPath('data.attributes.clinical_history_status', 'complete')
        ->assertJsonPath('data.attributes.photos_consent_signed', true);
    $this->getJson("/api/clients/{$ana->id}")->assertOk()
        ->assertJsonPath('data.attributes.clinical_history_status', null)
        ->assertJsonPath('data.attributes.photos_consent_signed', false);
});

it('does not read the answers nor the signatures of every history to list them', function (): void {
    ClinicalHistory::factory()->create();
    DB::enableQueryLog();
    $this->actingAs($this->admin)->getJson('/api/clients')->assertOk();

    $histories = collect(DB::getQueryLog())->pluck('query')->filter(fn (string $sql): bool => str_contains($sql, 'from "clinical_histories"'));
    expect($histories)->toHaveCount(1)->and($histories->first())->not->toContain('*');
});

it('narrows the list to the histories still to be completed, with their total', function (): void {
    ClinicalHistory::factory()->for(Client::factory()->create(['name' => 'Completa']))->create(['status' => ClinicalHistoryStatus::Complete]);
    ClinicalHistory::factory()->for(Client::factory()->create(['name' => 'En pausa']))->create();
    Client::factory()->create(['name' => 'Sin empezar']);

    $page = $this->actingAs($this->admin)->getJson('/api/clients?filter[clinical_history]=incomplete&page[size]=1')
        ->assertOk()->assertJsonPath('meta.page.total', 2)->assertJsonPath('data.0.attributes.name', 'En pausa');
    $this->getJson($page->json('links.next'))->assertOk()->assertJsonPath('data.0.attributes.name', 'Sin empezar');

    $this->getJson('/api/clients?filter[clinical_history]=other')->assertUnprocessable();
});

it('counts for a specialist only the histories of her own patients', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    app(RolePermissionService::class)->grant($role, 'clients.view');
    app(RolePermissionService::class)->grant($role, 'records.view');
    $specialist = userWithRole(Role::Specialist);
    Client::factory()->create(['name' => 'Suya'])->forceFill(['specialist_id' => $specialist->id])->save();
    Client::factory()->create(['name' => 'Ajena']);

    $this->actingAs($specialist)->getJson('/api/clients?filter[clinical_history]=incomplete')
        ->assertOk()->assertJsonPath('meta.page.total', 1)->assertJsonPath('data.0.attributes.name', 'Suya');
});

it('tells nothing about the records without records.view', function (): void {
    Client::factory()->create();
    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.view');
    $this->actingAs(userWithRole(Role::Assistant));

    $attributes = $this->getJson('/api/clients')->assertOk()->json('data.0.attributes');
    expect($attributes)->not->toHaveKeys(['clinical_history_status'])->not->toHaveKeys(['photos_consent_signed']);
    $this->getJson('/api/clients?filter[clinical_history]=incomplete')->assertForbidden();
});
