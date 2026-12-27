<?php

declare(strict_types=1);

use App\Models\Service;
use App\Modules\Users\Enums\Role;

it('corrects the name, area, duration and price of a service', function (): void {
    $service = Service::factory()->create(['name' => 'Peeling', 'area' => 'body', 'duration_minutes' => 30, 'price_cents' => 100000]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/services/{$service->id}", document('services', [
            'name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price' => 1400,
        ], (string) $service->id))
        ->assertOk()
        ->assertJsonPath('data.attributes', [
            'name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price' => 1400, 'is_active' => true,
        ]);

    expect($service->fresh()->price_cents)->toBe(140000);
});

it('keeps its own name, and does not take the name of another service', function (): void {
    $peeling = Service::factory()->create(['name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price_cents' => 140000]);
    Service::factory()->create(['name' => 'Microneedling']);
    $changes = fn (string $name): array => document('services', ['name' => $name, 'area' => 'facial', 'duration_minutes' => 60, 'price' => 1400], (string) $peeling->id);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/services/{$peeling->id}", $changes('Peeling Químico'))
        ->assertOk();
    $this->patchJson("/api/services/{$peeling->id}", $changes('microneedling'))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un servicio con ese nombre.']);

    expect($peeling->fresh()->name)->toBe('Peeling Químico');
});

it('switches a service off and on without touching the rest', function (): void {
    $service = Service::factory()->create(['name' => 'Masaje reductivo', 'area' => 'body', 'duration_minutes' => 60, 'price_cents' => 85000]);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson("/api/services/{$service->id}", document('services', ['is_active' => false], (string) $service->id))
        ->assertOk()
        ->assertJsonPath('data.attributes', [
            'name' => 'Masaje reductivo', 'area' => 'body', 'duration_minutes' => 60, 'price' => 850, 'is_active' => false,
        ]);
    $this->patchJson("/api/services/{$service->id}", document('services', ['is_active' => true], (string) $service->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.is_active', true);
});

it('says when the switch is neither on nor off', function (): void {
    $service = Service::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/services/{$service->id}", document('services', ['is_active' => 'maybe'], (string) $service->id))
        ->assertJsonApiValidationErrors(['is_active' => 'Elige si se ofrece o no.']);
});

it('lets an assistant change services only when her role can update them', function (): void {
    $service = Service::factory()->create();
    $assistant = userWithRole(Role::Assistant);
    $switchOff = document('services', ['is_active' => false], (string) $service->id);

    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/services.view")->assertSuccessful();

    $this->actingAs($assistant->fresh())->patchJson("/api/services/{$service->id}", $switchOff)->assertForbidden();
    expect($service->fresh()->is_active)->toBeTrue();

    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/services.update")->assertSuccessful();

    $this->actingAs($assistant->fresh())->patchJson("/api/services/{$service->id}", $switchOff)->assertOk();
    expect($service->fresh()->is_active)->toBeFalse();
});
