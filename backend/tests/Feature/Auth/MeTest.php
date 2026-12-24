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
        ->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => 'admin@bellaclinique.test',
            'role' => null,
            'permissions' => [],
        ]]);
});

it('rejects an unauthenticated request', function (): void {
    $this->getJson('/api/me')->assertUnauthorized();
});

it('includes the role and the permissions the user can use', function (): void {
    $role = Role::findByName(App\Modules\Users\Enums\Role::Assistant->value, 'web');
    $role->givePermissionTo(Permission::findOrCreate('clients.view', 'web'));
    $assistant = userWithRole(App\Modules\Users\Enums\Role::Assistant);

    $this->actingAs($assistant)
        ->getJson('/api/me')
        ->assertOk()
        ->assertJsonPath('data.role', 'Asistente')
        ->assertJsonPath('data.permissions', ['clients.view']);
});

it('gives the administrator every permission of the catalog', function (): void {
    $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator))
        ->getJson('/api/me')
        ->assertOk()
        ->assertJsonPath('data.role', 'Administración')
        ->assertJsonPath('data.permissions', app(PermissionCatalog::class)->names())
        ->assertJsonCount(21, 'data.permissions');
});
