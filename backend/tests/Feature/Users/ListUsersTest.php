<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;
use Spatie\Permission\Models\Role as RoleModel;

it('lists every user with role, status and last access for the administrator', function (): void {
    $admin = userWithRole(Role::Administrator, [
        'name' => 'Adriana Belmonte',
        'email' => 'adriana@belleclinique.test',
        'last_login_at' => Carbon::parse('2026-12-22 09:15:00'),
    ]);
    $assistant = userWithRole(Role::Assistant, ['name' => 'Claudia Mena', 'email' => 'claudia@belleclinique.test']);
    $invited = userWithRole(Role::Assistant, [
        'name' => 'Paola Ríos',
        'email' => 'paola@belleclinique.test',
        'password' => null,
    ]);
    $inactive = userWithRole(Role::Assistant, [
        'name' => 'Mónica Arreola',
        'email' => 'monica@belleclinique.test',
        'is_active' => false,
    ]);

    $adminRole = RoleModel::findByName('Administración', 'web')->id;
    $assistantRole = RoleModel::findByName('Asistente', 'web')->id;
    $item = fn (User $user, string $status, ?string $lastLogin, int $role): array => [
        'id' => (string) $user->id,
        'type' => 'users',
        'attributes' => ['name' => $user->name, 'email' => $user->email, 'status' => $status, 'is_active' => $user->is_active, 'last_login_at' => $lastLogin, 'specialist' => null],
        'relationships' => ['roles' => ['data' => [['id' => (string) $role, 'type' => 'roles']]]],
        'links' => ['self' => url('/api/users/'.$user->id)],
    ];

    $response = $this->actingAs($admin)
        ->getJson('/api/users?include=roles')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('data', [
            $item($admin, 'active', '2026-12-22T09:15:00+00:00', $adminRole),
            $item($assistant, 'active', null, $assistantRole),
            $item($invited, 'invited', null, $assistantRole),
            $item($inactive, 'inactive', null, $assistantRole),
        ]);

    expect(collect($response->json('included'))->pluck('attributes.name')->all())->toBe(['Administración', 'Asistente']);
});

it('forbids the list to a user without the Administración role', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)->getJson('/api/users')->assertForbidden();
});

it('rejects the list without a session', function (): void {
    $this->getJson('/api/users')->assertUnauthorized();
});

it('does not count a suspended pending invitation as active', function (): void {
    $admin = userWithRole(Role::Administrator);
    userWithRole(Role::Assistant, ['password' => null]);
    userWithRole(Role::Assistant, ['password' => null, 'is_active' => false]);

    $this->actingAs($admin)->getJson('/api/users')->assertOk()->assertJsonPath('meta.active', 2);
});
