<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Spatie\Permission\Models\Role as RoleModel;

it('lists each role with its permissions, the administrator with all of them and not editable', function (): void {
    $everything = [
        'appointments.view', 'appointments.create', 'appointments.update', 'appointments.delete',
        'clients.view', 'clients.create', 'clients.update', 'clients.delete',
        'records.view', 'records.create', 'records.update', 'records.delete',
        'inventory.view', 'inventory.create', 'inventory.update', 'inventory.delete',
        'sales.view', 'sales.create', 'sales.update', 'sales.delete',
        'reports.view',
        'services.view', 'services.create', 'services.update',
    ];

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/roles')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                ['type' => 'roles', 'id' => (string) $admin = RoleModel::findByName('Administración', 'web')->id, 'attributes' => ['name' => 'Administración', 'editable' => false, 'permissions' => $everything, 'users_count' => 1], 'links' => ['self' => url('/api/roles/'.$admin)]],
                ['type' => 'roles', 'id' => (string) $assistant = RoleModel::findByName('Asistente', 'web')->id, 'attributes' => ['name' => 'Asistente', 'editable' => true, 'permissions' => [], 'users_count' => 0], 'links' => ['self' => url('/api/roles/'.$assistant)]],
                ['type' => 'roles', 'id' => (string) $specialist = RoleModel::findByName('Especialista', 'web')->id, 'attributes' => ['name' => 'Especialista', 'editable' => true, 'permissions' => [], 'users_count' => 0], 'links' => ['self' => url('/api/roles/'.$specialist)]],
            ],
            'links' => ['self' => url('/api/roles')],
        ]);
});

it('keeps the roles away from a user without the Administración role', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/roles')->assertForbidden();
});

it('counts the people in each role', function (): void {
    $admin = userWithRole(Role::Administrator);
    userWithRole(Role::Assistant);
    userWithRole(Role::Assistant);

    $this->actingAs($admin)
        ->getJson('/api/roles')
        ->assertOk()
        ->assertJsonPath('data.0.attributes.users_count', 1)
        ->assertJsonPath('data.1.attributes.users_count', 2);
});
