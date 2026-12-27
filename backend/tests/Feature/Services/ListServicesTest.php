<?php

declare(strict_types=1);

use App\Models\Service;
use App\Modules\Users\Enums\Role;

it('lists the services by name, with their area, duration, price and whether they are offered', function (): void {
    $peeling = Service::factory()->create(['name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price_cents' => 140000]);
    Service::factory()->create(['name' => 'Drenaje linfático', 'area' => 'body', 'duration_minutes' => 60, 'price_cents' => 90050, 'is_active' => false]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/services')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.attributes', [
            'name' => 'Drenaje linfático', 'area' => 'body', 'duration_minutes' => 60, 'price' => 900.5, 'is_active' => false,
        ])
        ->assertJsonPath('data.1', [
            'id' => (string) $peeling->id,
            'type' => 'services',
            'attributes' => ['name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price' => 1400, 'is_active' => true],
            'links' => ['self' => url('/api/services/'.$peeling->id)],
        ]);
});

it('lists the services only for roles that can see them', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/services')->assertForbidden();
});
