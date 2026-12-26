<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClientNote;
use App\Models\ClinicalHistory;
use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

// Probes from the independent verification of the specialist scope, kept as regression tests.

function probeGrant(Role $role, array $permissions): void
{
    foreach ($permissions as $permission) {
        RoleModel::findByName($role->value, 'web')->givePermissionTo(Permission::findOrCreate($permission, 'web'));
    }
}

function probeSpecialist(string $name): User
{
    probeGrant(Role::Specialist, ['clients.view', 'clients.update', 'clients.create', 'records.view', 'records.create']);
    $user = userWithRole(Role::Specialist, ['name' => $name, 'password' => 'secret-pass-123']);
    $user->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);

    return $user;
}

function probePatient(?User $specialist, string $name): Client
{
    $client = Client::factory()->create(['name' => $name]);
    $client->specialist_id = $specialist?->id;
    $client->save();

    return $client;
}

it('authenticates before finding the patient on every patient route', function (): void {
    $routes = collect(Route::getRoutes()->getRoutes())->filter(fn ($route) => str_contains($route->uri(), '{client}'));
    expect($routes)->not->toBeEmpty();

    foreach ($routes as $route) {
        $middleware = collect(Route::gatherRouteMiddleware($route));
        $auth = $middleware->search(fn ($m) => str_starts_with((string) $m, Authenticate::class));
        $bind = $middleware->search(fn ($m) => $m === SubstituteBindings::class);

        expect($auth)->not->toBeFalse()->and($bind)->not->toBeFalse();
        expect($auth)->toBeLessThan($bind, $route->uri());
    }
});

it('hides another patient after a real sign in, not only with actingAs', function (): void {
    $mariana = probeSpecialist('Mariana');
    $theirs = probePatient(probeSpecialist('Paola'), 'Berta Ruiz');
    $hers = probePatient($mariana, 'Ana López');

    $this->withHeader('Origin', 'http://localhost')->withHeader('Referer', 'http://localhost/')
        ->postJson('/api/login', document('sessions', ['email' => $mariana->email, 'password' => 'secret-pass-123']))
        ->assertSuccessful();
    $this->withHeader('Origin', 'http://localhost')->getJson('/api/clients/'.$theirs->id)->assertNotFound();
    $this->withHeader('Origin', 'http://localhost')->getJson('/api/clients/'.$hers->id)->assertOk();
    $this->withHeader('Origin', 'http://localhost')->getJson('/api/clients')->assertJsonCount(1, 'data');
});

it('hides a patient nobody has in charge from a specialist', function (): void {
    $mariana = probeSpecialist('Mariana');
    $nobodys = probePatient(null, 'Carla Soto');

    $this->actingAs($mariana)->getJson('/api/clients')->assertJsonCount(0, 'data')->assertJsonPath('meta.page.total', 0);
    $this->getJson('/api/clients/'.$nobodys->id)->assertNotFound();
    $this->getJson('/api/clients/'.$nobodys->id.'/notes')->assertNotFound();
    $this->getJson('/api/clients/'.$nobodys->id.'/clinical-history')->assertNotFound();
});

it('does not tell a specialist how many patients others have', function (): void {
    $mariana = probeSpecialist('Mariana');
    $paola = probeSpecialist('Paola');
    foreach (range(1, 5) as $i) {
        probePatient($paola, "Berta Ruiz $i");
    }

    $this->actingAs($mariana)->getJson('/api/clients?filter[search]=Berta')->assertJsonCount(0, 'data')->assertJsonPath('meta.page.total', 0);
    $this->getJson('/api/clients?page[number]=2&page[size]=1')->assertJsonCount(0, 'data');
});

it('answers 404 to odd patient ids', function (string $key): void {
    $mariana = probeSpecialist('Mariana');
    probePatient(probeSpecialist('Paola'), 'Berta Ruiz');

    $this->actingAs($mariana)->getJson('/api/clients/'.$key)->assertNotFound();
})->with(['1 OR 1=1' => [urlencode('1 OR 1=1')], 'with spaces' => ['%201'], 'leading zero' => ['01'], 'float' => ['1.0'], 'negative' => ['-1']]);

it('follows a role change on the next request', function (): void {
    probeGrant(Role::Assistant, ['clients.view']);
    $user = probeSpecialist('Mariana');
    $theirs = probePatient(probeSpecialist('Paola'), 'Berta Ruiz');
    $this->actingAs($user)->getJson('/api/clients/'.$theirs->id)->assertNotFound();

    $user->syncRoles([Role::Assistant->value]);
    $this->actingAs($user->fresh())->getJson('/api/clients/'.$theirs->id)->assertOk();

    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson('/api/clients/'.$theirs->id)->assertOk();
    $assistant->syncRoles([Role::Specialist->value]);
    $this->actingAs($assistant->fresh())->getJson('/api/clients/'.$theirs->id)->assertNotFound();
});

it('shows every patient to the assistant and to administration', function (Role $role): void {
    probeGrant(Role::Assistant, ['clients.view', 'records.view']);
    $viewer = userWithRole($role);
    $theirs = probePatient(probeSpecialist('Paola'), 'Berta Ruiz');
    probePatient(null, 'Carla Soto');

    $this->actingAs($viewer)->getJson('/api/clients')->assertJsonCount(2, 'data')->assertJsonPath('meta.page.total', 2);
    foreach (['', '/notes', '/clinical-history', '/specialist-changes'] as $path) {
        $this->getJson('/api/clients/'.$theirs->id.$path)->assertOk();
    }
})->with(['Asistente' => [Role::Assistant], 'Administración' => [Role::Administrator]]);

it('answers 401 to a guest before looking up the patient', function (): void {
    $client = probePatient(null, 'Carla Soto');

    $this->getJson('/api/clients/'.$client->id)->assertUnauthorized();
    $this->getJson('/api/clients/999999')->assertUnauthorized();
});

it('answers 404 to a specialist without clients.view for someone else’s patient', function (): void {
    $user = userWithRole(Role::Specialist);
    $theirs = probePatient(probeSpecialist('Paola'), 'Berta Ruiz');
    RoleModel::findByName(Role::Specialist->value, 'web')->revokePermissionTo('clients.view');

    $this->actingAs($user->fresh())->getJson('/api/clients/'.$theirs->id)->assertNotFound();
});

it('changes nothing when a specialist writes to someone else’s patient', function (): void {
    $mariana = probeSpecialist('Mariana');
    $paola = probeSpecialist('Paola');
    $theirs = probePatient($paola, 'Berta Ruiz');

    $this->actingAs($mariana)->postJson('/api/clients/'.$theirs->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $mariana->id]))->assertNotFound();
    $this->putJson('/api/clients/'.$theirs->id.'/clinical-history', document('clinical-histories', ['answers' => []]))->assertNotFound();
    $this->postJson('/api/clients/'.$theirs->id.'/notes', document('client-notes', ['body' => 'x']))->assertNotFound();

    expect($theirs->fresh()?->specialist_id)->toBe($paola->id)
        ->and(ClientNote::query()->count())->toBe(0)
        ->and(ClinicalHistory::query()->count())->toBe(0);
});

it('stops showing a patient to the specialist who moves her away', function (): void {
    $mariana = probeSpecialist('Mariana');
    $paola = probeSpecialist('Paola');
    $hers = probePatient($mariana, 'Ana López');

    $this->actingAs($mariana)->postJson('/api/clients/'.$hers->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $paola->id]))->assertCreated();
    $this->getJson('/api/clients/'.$hers->id)->assertNotFound();
});
