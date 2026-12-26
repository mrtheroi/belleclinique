<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;

it('offers the role «Especialista» next to Administración and Asistente', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/roles')
        ->assertOk()
        ->assertJsonPath('data.*.attributes.name', ['Administración', 'Asistente', 'Especialista']);
});

it('gives someone the role «Especialista»', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$assistant->id, document('users', ['role' => 'Especialista'], (string) $assistant->id))
        ->assertOk();

    expect($assistant->fresh()?->hasRole('Especialista'))->toBeTrue();
});
