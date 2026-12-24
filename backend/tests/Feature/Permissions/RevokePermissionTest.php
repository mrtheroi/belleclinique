<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

/**
 * @param  list<string>  $permissions
 */
function assistantRoleWith(array $permissions): RoleModel
{
    $role = RoleModel::findByName(Role::Assistant->value, 'web');
    foreach ($permissions as $permission) {
        $role->givePermissionTo(Permission::findOrCreate($permission, 'web'));
    }

    return $role;
}

it('revokes one permission and keeps the others of the module', function (): void {
    $role = assistantRoleWith(['clients.view', 'clients.create', 'clients.update', 'sales.view']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->deleteJson('/api/roles/'.$role->id.'/permissions/clients.create')
        ->assertOk()
        ->assertJsonPath('data.attributes.permissions', ['clients.view', 'clients.update', 'sales.view']);
});

it('removes the rest of the module when it revokes view', function (): void {
    $role = assistantRoleWith(['clients.view', 'clients.create', 'clients.delete', 'sales.view']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->deleteJson('/api/roles/'.$role->id.'/permissions/clients.view')
        ->assertOk()
        ->assertJsonPath('data.attributes.permissions', ['sales.view']);
});

it('does not let anyone revoke from the Administración role', function (): void {
    $administrator = RoleModel::findByName(Role::Administrator->value, 'web');

    $this->actingAs(userWithRole(Role::Administrator))
        ->deleteJson('/api/roles/'.$administrator->id.'/permissions/clients.view')
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['role' => 'Administración siempre tiene acceso completo.']);
});

it('rejects revoking a permission that is not in the catalog', function (string $permission): void {
    $role = assistantRoleWith(['clients.view']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->deleteJson('/api/roles/'.$role->id.'/permissions/'.$permission)
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['permission' => 'Ese permiso no existe.']);

    expect($role->fresh()?->permissions->pluck('name')->all())->toBe(['clients.view']);
})->with(['users.view', 'clients', 'clients.export']);

it('forbids changing permissions to a user without the Administración role', function (): void {
    $role = assistantRoleWith([]);
    $this->actingAs(userWithRole(Role::Assistant));

    $this->putJson('/api/roles/'.$role->id.'/permissions/clients.view')->assertForbidden();
    $this->deleteJson('/api/roles/'.$role->id.'/permissions/clients.view')->assertForbidden();
    expect($role->fresh()?->permissions)->toBeEmpty();
});
