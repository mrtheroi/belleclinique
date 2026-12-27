<?php

declare(strict_types=1);

use App\Models\Service;
use App\Modules\Users\Enums\Role;

it('adds a service that is offered from the start', function (): void {
    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/services', document('services', [
            'name' => '  Limpieza   facial profunda ', 'area' => 'facial', 'duration_minutes' => 60, 'price' => 950.5,
        ]));

    $service = Service::query()->sole();
    $response->assertCreated()
        ->assertJsonPath('data.id', (string) $service->id)
        ->assertJsonPath('data.attributes', [
            'name' => 'Limpieza facial profunda', 'area' => 'facial', 'duration_minutes' => 60, 'price' => 950.5, 'is_active' => true,
        ]);
    expect($service->price_cents)->toBe(95050);
});

it('says what is missing, as in the design', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/services', document('services', ['name' => ' ', 'area' => '', 'duration_minutes' => '', 'price' => '']))
        ->assertJsonApiValidationErrors([
            'name' => 'Escribe el nombre del servicio.',
            'area' => 'Elige un área.',
            'duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.',
            'price' => 'Escribe el precio.',
        ]);

    expect(Service::query()->count())->toBe(0);
});

it('takes from 15 to 240 minutes in steps of 5, and no negative price', function (mixed $minutes, mixed $price, array $errors): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/services', document('services', ['name' => 'Toxina botulínica', 'area' => 'injectable', 'duration_minutes' => $minutes, 'price' => $price]))
        ->assertJsonApiValidationErrors($errors);
})->with([
    'too short' => [10, 500, ['duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.']],
    'too long' => [245, 500, ['duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.']],
    'not a step of 5' => [32, 500, ['duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.']],
    'not whole minutes' => [30.5, 500, ['duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.']],
    'negative price' => [30, -1, ['price' => 'Escribe el precio.']],
    'price with fractions of a cent' => [30, 10.555, ['price' => 'Escribe el precio.']],
    'price beyond what the clinic charges' => [30, 1000000.01, ['price' => 'Escribe el precio.']],
]);

it('takes the shortest and longest durations and a free service', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/services', document('services', ['name' => 'Valoración', 'area' => 'injectable', 'duration_minutes' => 15, 'price' => 0]))
        ->assertCreated();
    $this->postJson('/api/services', document('services', ['name' => 'Sesión larga', 'area' => 'body', 'duration_minutes' => 240, 'price' => 0]))
        ->assertCreated();
});

it('does not take a name another service has, whatever its capitals and accents', function (): void {
    Service::factory()->create(['name' => 'Peeling químico']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/services', document('services', ['name' => 'PEELING QUIMICO', 'area' => 'facial', 'duration_minutes' => 45, 'price' => 1400]))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un servicio con ese nombre.']);

    expect(Service::query()->count())->toBe(1);
});

it('lets an assistant add services only when her role can create them', function (): void {
    $assistant = userWithRole(Role::Assistant);
    $service = document('services', ['name' => 'Masaje reductivo', 'area' => 'body', 'duration_minutes' => 60, 'price' => 850]);

    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/services.view")->assertSuccessful();

    $this->actingAs($assistant->fresh())->postJson('/api/services', $service)->assertForbidden();

    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/services.create")->assertSuccessful();

    $this->actingAs($assistant->fresh())->postJson('/api/services', $service)->assertCreated();
});
