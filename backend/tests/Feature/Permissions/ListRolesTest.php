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
    ];

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/roles')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['id' => RoleModel::findByName('Administración', 'web')->id, 'name' => 'Administración', 'editable' => false, 'permissions' => $everything],
            ['id' => RoleModel::findByName('Asistente', 'web')->id, 'name' => 'Asistente', 'editable' => true, 'permissions' => []],
        ]]);
});

it('keeps the roles away from a user without the Administración role', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/roles')->assertForbidden();
});
