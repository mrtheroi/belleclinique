<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Permissions\Services\PermissionCatalog;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

it('returns the authenticated user', function (): void {
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $this->actingAs($user)
        ->getJson('/api/me')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'users',
                'id' => (string) $user->id,
                'attributes' => ['name' => $user->name, 'email' => 'admin@bellaclinique.test', 'permissions' => []],
                'links' => ['self' => url('/api/users/'.$user->id)],
            ],
            'links' => ['self' => url('/api/me')],
        ]);
});

it('rejects an unauthenticated request', function (): void {
    $this->getJson('/api/me')->assertUnauthorized();
});

it('includes the role and the permissions the user can use', function (): void {
    $role = Role::findByName(App\Modules\Users\Enums\Role::Assistant->value, 'web');
    $role->givePermissionTo(Permission::findOrCreate('clients.view', 'web'));
    $assistant = userWithRole(App\Modules\Users\Enums\Role::Assistant);

    $this->actingAs($assistant)
        ->getJson('/api/me?include=roles')
        ->assertOk()
        ->assertJsonPath('included.0.attributes.name', 'Asistente')
        ->assertJsonPath('data.attributes.permissions', ['clients.view']);
});

it('gives the administrator every permission of the catalog', function (): void {
    $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator))
        ->getJson('/api/me?include=roles')
        ->assertOk()
        ->assertJsonPath('included.0.attributes.name', 'Administración')
        ->assertJsonPath('data.attributes.permissions', app(PermissionCatalog::class)->names())
        ->assertJsonCount(21, 'data.attributes.permissions');
});
