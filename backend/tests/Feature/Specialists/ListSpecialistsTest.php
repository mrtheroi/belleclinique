<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;

it('lists the specialists with their areas and room, by name', function (): void {
    $paola = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $paola->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    $mariana = userWithRole(Role::Administrator, ['name' => 'Dra. Mariana Ortega']);
    $mariana->specialist()->create(['areas' => ['body', 'injectable'], 'room' => 'Consultorio 1']);
    userWithRole(Role::Assistant, ['name' => 'Ana Torres']);

    $this->actingAs($mariana)
        ->getJson('/api/specialists')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0', [
            'id' => (string) $mariana->id,
            'type' => 'specialists',
            'attributes' => ['name' => 'Dra. Mariana Ortega', 'areas' => ['injectable', 'body'], 'room' => 'Consultorio 1'],
        ])
        ->assertJsonPath('data.1.attributes.name', 'Paola Ríos');
});

it('does not offer a specialist whose access is suspended', function (): void {
    $karla = userWithRole(Role::Specialist, ['name' => 'Karla Medina', 'is_active' => false]);
    $karla->specialist()->create(['areas' => ['body'], 'room' => 'Cabina 3']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/specialists')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});
