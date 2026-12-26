<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\User;
use App\Modules\Users\Enums\Role;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

function specialistWhoCanSeePatients(string $name): User
{
    RoleModel::findByName(Role::Specialist->value, 'web')->givePermissionTo(Permission::findOrCreate('clients.view', 'web'));
    $specialist = userWithRole(Role::Specialist, ['name' => $name]);
    $specialist->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);

    return $specialist;
}

function patientOf(?User $specialist, string $name): Client
{
    $client = Client::factory()->create(['name' => $name]);
    $client->specialist_id = $specialist?->id;
    $client->save();

    return $client;
}

it('shows a specialist only the patients in her charge', function (): void {
    $mariana = specialistWhoCanSeePatients('Dra. Mariana Ortega');
    $paola = specialistWhoCanSeePatients('Paola Ríos');
    patientOf($mariana, 'Ana López');
    patientOf($paola, 'Berta Ruiz');
    patientOf(null, 'Carla Soto');

    $this->actingAs($mariana)
        ->getJson('/api/clients')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.attributes.name', 'Ana López')
        ->assertJsonPath('meta.page.total', 1);
});

it('answers 404 to a specialist for a patient who is not in her charge', function (string $method, string $path, array $body): void {
    $mariana = specialistWhoCanSeePatients('Dra. Mariana Ortega');
    foreach (['clients.update', 'records.view', 'records.create'] as $permission) {
        RoleModel::findByName(Role::Specialist->value, 'web')->givePermissionTo(Permission::findOrCreate($permission, 'web'));
    }
    $someoneElses = patientOf(specialistWhoCanSeePatients('Paola Ríos'), 'Berta Ruiz');

    $this->actingAs($mariana)
        ->json($method, '/api/clients/'.$someoneElses->id.$path, $body)
        ->assertNotFound();
})->with([
    'her file' => ['GET', '', []],
    'correcting her data' => ['PATCH', '', ['data' => ['type' => 'clients', 'id' => 'x', 'attributes' => []]]],
    'her notes' => ['GET', '/notes', []],
    'writing a note' => ['POST', '/notes', ['data' => ['type' => 'client-notes', 'attributes' => ['body' => 'Hola']]]],
    'her clinical history' => ['GET', '/clinical-history', []],
    'capturing her history' => ['PUT', '/clinical-history', ['data' => ['type' => 'clinical-histories', 'attributes' => []]]],
    'her moves' => ['GET', '/specialist-changes', []],
    'moving her' => ['POST', '/specialist-changes', ['data' => ['type' => 'specialist-changes', 'attributes' => ['specialist_id' => null]]]],
]);

it('lets a specialist open everything of a patient in her charge', function (string $path): void {
    $mariana = specialistWhoCanSeePatients('Dra. Mariana Ortega');
    RoleModel::findByName(Role::Specialist->value, 'web')->givePermissionTo(Permission::findOrCreate('records.view', 'web'));
    $hers = patientOf($mariana, 'Ana López');

    $this->actingAs($mariana)->getJson('/api/clients/'.$hers->id.$path)->assertOk();
})->with(['her file' => [''], 'her notes' => ['/notes'], 'her clinical history' => ['/clinical-history'], 'her moves' => ['/specialist-changes']]);

it('keeps showing every patient to administration, even with a specialist profile', function (): void {
    $owner = userWithRole(Role::Administrator, ['name' => 'Dra. Elena Valdés']);
    $owner->specialist()->create(['areas' => ['injectable'], 'room' => 'Consultorio 1']);
    $someoneElses = patientOf(specialistWhoCanSeePatients('Paola Ríos'), 'Berta Ruiz');
    patientOf(null, 'Carla Soto');

    $this->actingAs($owner)->getJson('/api/clients')->assertJsonCount(2, 'data');
    $this->getJson('/api/clients/'.$someoneElses->id)->assertOk();
});

it('searches only among her patients', function (string $search): void {
    $mariana = specialistWhoCanSeePatients('Dra. Mariana Ortega');
    $hers = patientOf($mariana, 'Ana López');
    $hers->phone = '5512345678';
    $hers->save();
    $theirs = patientOf(specialistWhoCanSeePatients('Paola Ríos'), 'Ana Ruiz');
    $theirs->phone = '5512349999';
    $theirs->save();

    $this->actingAs($mariana)
        ->getJson('/api/clients?filter[search]='.urlencode($search))
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.attributes.name', 'Ana López');
})->with(['by name' => ['Ana'], 'by phone' => ['551234']]);
