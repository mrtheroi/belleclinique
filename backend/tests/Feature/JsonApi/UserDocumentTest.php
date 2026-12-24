<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

it('shows a user as a JSON:API document with its role included', function (): void {
    $admin = userWithRole(Role::Administrator);
    $claudia = userWithRole(Role::Assistant, [
        'name' => 'Claudia Mena',
        'email' => 'claudia@belleclinique.test',
        'last_login_at' => Carbon::parse('2026-10-30 18:10:00'),
    ]);
    $assistantRole = RoleModel::findByName('Asistente', 'web');

    $this->actingAs($admin)
        ->getJson('/api/users/'.$claudia->id.'?include=roles')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'users',
                'id' => (string) $claudia->id,
                'attributes' => [
                    'name' => 'Claudia Mena',
                    'email' => 'claudia@belleclinique.test',
                    'status' => 'active',
                    'is_active' => true,
                    'last_login_at' => '2026-10-30T18:10:00+00:00',
                    'specialist' => null,
                ],
                'relationships' => [
                    'roles' => ['data' => [['type' => 'roles', 'id' => (string) $assistantRole->id]]],
                ],
                'links' => ['self' => url('/api/users/'.$claudia->id)],
            ],
            'included' => [[
                'type' => 'roles',
                'id' => (string) $assistantRole->id,
                'attributes' => ['name' => 'Asistente', 'editable' => true, 'permissions' => [], 'users_count' => 1],
                'links' => ['self' => url('/api/roles/'.$assistantRole->id)],
            ]],
            'links' => ['self' => url('/api/users/'.$claudia->id.'?include=roles')],
        ]);
});

it('describes the current user with the permissions they can use', function (): void {
    $assistantRole = RoleModel::findByName('Asistente', 'web');
    $assistantRole->givePermissionTo(Permission::findOrCreate('clients.view', 'web'));
    $claudia = userWithRole(Role::Assistant, ['name' => 'Claudia Mena', 'email' => 'claudia@belleclinique.test']);

    $this->actingAs($claudia)
        ->getJson('/api/me?include=roles')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'users',
                'id' => (string) $claudia->id,
                'attributes' => ['name' => 'Claudia Mena', 'email' => 'claudia@belleclinique.test', 'permissions' => ['clients.view']],
                'relationships' => ['roles' => ['data' => [['type' => 'roles', 'id' => (string) $assistantRole->id]]]],
                'links' => ['self' => url('/api/users/'.$claudia->id)],
            ],
            'included' => [[
                'type' => 'roles',
                'id' => (string) $assistantRole->id,
                'attributes' => ['name' => 'Asistente', 'editable' => true, 'permissions' => ['clients.view'], 'users_count' => 1],
                'links' => ['self' => url('/api/roles/'.$assistantRole->id)],
            ]],
            'links' => ['self' => url('/api/me?include=roles')],
        ]);
});

it('includes the role of the current user when asked, so the menu can follow it', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)
        ->getJson('/api/me?include=roles')
        ->assertOk()
        ->assertJsonPath('data.relationships.roles.data.0.type', 'roles')
        ->assertJsonPath('included.0.attributes.name', 'Asistente');
});
