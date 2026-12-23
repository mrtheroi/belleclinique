<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

function userWithRole(Role $role, array $attributes = []): User
{
    $user = User::factory()->create($attributes);
    $user->assignRole($role->value);

    return $user;
}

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

    $this->actingAs($admin)
        ->getJson('/api/users')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['id' => $admin->id, 'name' => 'Adriana Belmonte', 'email' => 'adriana@belleclinique.test', 'role' => 'Administración', 'status' => 'active', 'last_login_at' => '2026-12-22T09:15:00+00:00'],
            ['id' => $assistant->id, 'name' => 'Claudia Mena', 'email' => 'claudia@belleclinique.test', 'role' => 'Asistente', 'status' => 'active', 'last_login_at' => null],
            ['id' => $invited->id, 'name' => 'Paola Ríos', 'email' => 'paola@belleclinique.test', 'role' => 'Asistente', 'status' => 'invited', 'last_login_at' => null],
            ['id' => $inactive->id, 'name' => 'Mónica Arreola', 'email' => 'monica@belleclinique.test', 'role' => 'Asistente', 'status' => 'inactive', 'last_login_at' => null],
        ]]);
});

it('forbids the list to a user without the Administración role', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)->getJson('/api/users')->assertForbidden();
});

it('rejects the list without a session', function (): void {
    $this->getJson('/api/users')->assertUnauthorized();
});
