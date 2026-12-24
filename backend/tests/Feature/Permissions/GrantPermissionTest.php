<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Models\Role as RoleModel;

function assistantRoleId(): int
{
    return RoleModel::findByName(Role::Assistant->value, 'web')->id;
}

beforeEach(function (): void {
    Route::middleware(['api', 'auth:sanctum', 'can:clients.view'])
        ->get('/api/test/clients', fn () => response()->json(['ok' => true]));
});

it('grants a permission to a role and its users can use it right away', function (): void {
    $admin = userWithRole(Role::Administrator);
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($admin)
        ->putJson('/api/roles/'.assistantRoleId().'/permissions/clients.view')
        ->assertOk()
        ->assertJsonPath('data.attributes.name', 'Asistente')
        ->assertJsonPath('data.attributes.permissions', ['clients.view']);

    app('auth')->forgetGuards();
    $this->actingAs($assistant)->getJson('/api/test/clients')->assertOk();
});

it('also grants view when it grants create, update or delete', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/roles/'.assistantRoleId().'/permissions/clients.update')
        ->assertOk()
        ->assertJsonPath('data.attributes.permissions', ['clients.view', 'clients.update']);
});

it('rejects a permission that is not in the catalog', function (string $permission): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/roles/'.assistantRoleId().'/permissions/'.$permission)
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['permission' => 'Ese permiso no existe.']);

    expect(RoleModel::findByName(Role::Assistant->value, 'web')->permissions)->toBeEmpty();
})->with(['users.view', 'roles.update', 'reports.create', 'clients.export']);

it('does not let anyone edit the Administración role', function (): void {
    $administrator = RoleModel::findByName(Role::Administrator->value, 'web');

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/roles/'.$administrator->id.'/permissions/clients.view')
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['role' => 'Administración siempre tiene acceso completo.']);

    expect($administrator->fresh()?->permissions)->toBeEmpty();
});
