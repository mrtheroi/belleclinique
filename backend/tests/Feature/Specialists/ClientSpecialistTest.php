<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Specialists\Services\ClientSpecialistService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

it('puts a client in the charge of a specialist and records who moved her', function (): void {
    $client = Client::query()->create(clientAttributes());
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    $mariana->specialist()->create(['areas' => ['injectable'], 'room' => 'Consultorio 1']);
    $secretary = userWithRole(Role::Administrator, ['name' => 'Ana Torres']);

    $this->actingAs($secretary)
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $mariana->id]))
        ->assertCreated()
        ->assertJsonPath('data.type', 'specialist-changes')
        ->assertJsonPath('data.attributes.from_name', null)
        ->assertJsonPath('data.attributes.to_name', 'Dra. Mariana Ortega')
        ->assertJsonPath('data.attributes.moved_by_name', 'Ana Torres');

    $this->getJson('/api/clients/'.$client->id)
        ->assertJsonPath('data.attributes.specialist', ['id' => (string) $mariana->id, 'name' => 'Dra. Mariana Ortega']);
});

it('lists clients with their specialist without one query per client', function (): void {
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    foreach (['Ana', 'Berta', 'Carla', 'Diana'] as $name) {
        $client = Client::factory()->create(['name' => $name]);
        $client->specialist_id = $mariana->id;
        $client->save();
    }
    $this->actingAs(userWithRole(Role::Administrator));

    DB::enableQueryLog();
    $this->getJson('/api/clients')->assertOk()->assertJsonPath('data.3.attributes.specialist.name', 'Dra. Mariana Ortega');

    expect(collect(DB::getQueryLog())->filter(fn (array $q): bool => str_contains($q['query'], 'from "users"'))->count())->toBe(1);
});

it('shows the moves of a patient, the latest first', function (): void {
    $client = Client::factory()->create();
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    $mariana->specialist()->create(['areas' => ['injectable'], 'room' => 'Consultorio 1']);
    $paola = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $paola->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    $this->actingAs(userWithRole(Role::Administrator, ['name' => 'Ana Torres']));

    $this->travelTo('2026-12-01 10:00:00');
    $this->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $mariana->id]))->assertCreated();
    $this->travelTo('2026-12-20 12:30:00');
    $this->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $paola->id]))->assertCreated();

    $this->getJson('/api/clients/'.$client->id.'/specialist-changes')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.attributes', ['from_name' => 'Dra. Mariana Ortega', 'to_name' => 'Paola Ríos', 'moved_by_name' => 'Ana Torres', 'moved_at' => '2026-12-20T12:30:00+00:00'])
        ->assertJsonPath('data.1.attributes.from_name', null)
        ->assertJsonPath('data.1.attributes.to_name', 'Dra. Mariana Ortega');
});

it('does not put a patient in the charge of a suspended specialist', function (): void {
    $client = Client::factory()->create();
    $karla = userWithRole(Role::Specialist, ['is_active' => false]);
    $karla->specialist()->create(['areas' => ['body'], 'room' => 'Cabina 3']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $karla->id]))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Elige a alguien que sea especialista.']);

    expect($client->fresh()?->specialist_id)->toBeNull();
});

it('leaves a patient with nobody in charge and records it', function (): void {
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    $client = Client::factory()->create();
    $client->specialist_id = $mariana->id;
    $client->save();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => null]))
        ->assertCreated()
        ->assertJsonPath('data.attributes.from_name', 'Dra. Mariana Ortega')
        ->assertJsonPath('data.attributes.to_name', null);

    expect($client->fresh()?->specialist_id)->toBeNull();
});

it('asks for a specialist who exists', function (array $attributes, string $message): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', $attributes))
        ->assertJsonApiValidationErrors(['specialist_id' => $message]);
})->with([
    'no specialist given' => [[], 'Elige a la especialista.'],
    'someone who is not a specialist' => [fn (): array => ['specialist_id' => (string) userWithRole(Role::Assistant)->id], 'Elige a alguien que sea especialista.'],
    'nobody with that id' => [['specialist_id' => '999'], 'Elige a alguien que sea especialista.'],
]);

it('lets only who can update patients move them, and only who can see them read the moves', function (): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Assistant));

    $this->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => null]))->assertForbidden();
    $this->getJson('/api/clients/'.$client->id.'/specialist-changes')->assertForbidden();
    $this->getJson('/api/specialists')->assertForbidden();
});

it('lets an assistant who can only see patients read the moves but not move them', function (): void {
    RoleModel::findByName(Role::Assistant->value, 'web')->givePermissionTo(Permission::findOrCreate('clients.view', 'web'));
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Assistant));

    $this->getJson('/api/clients/'.$client->id.'/specialist-changes')->assertOk();
    $this->getJson('/api/specialists')->assertOk();
    $this->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => null]))->assertForbidden();
});

it('answers a specialist that is not a text with a validation error', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => ['3']]))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Elige a la especialista.']);
});

it('records the move from whoever has the patient now, even if another move just happened', function (): void {
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    $paola = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $karla = userWithRole(Role::Specialist, ['name' => 'Karla Medina']);
    $secretary = userWithRole(Role::Administrator);
    $client = Client::factory()->create();
    $client->specialist_id = $mariana->id;
    $client->save();
    $seenBeforeTheOtherMove = Client::query()->findOrFail($client->id);

    $moves = app(ClientSpecialistService::class);
    $moves->move(Client::query()->findOrFail($client->id), $secretary, $paola);
    $change = $moves->move($seenBeforeTheOtherMove, $secretary, $karla);

    expect($change->from?->name)->toBe('Paola Ríos')
        ->and($client->fresh()?->specialist_id)->toBe($karla->id);
});
