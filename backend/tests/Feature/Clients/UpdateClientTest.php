<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

it('corrects the personal data of a client', function (): void {
    Carbon::setTestNow('2026-12-01 18:00:00');
    $client = Client::factory()->create();
    Carbon::setTestNow('2026-12-23 10:00:00');
    $corrected = clientAttributes(['name' => 'Lucía Fernández Ruiz', 'marital_status' => 'single', 'phone' => '5587654321']);

    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', $corrected, $client->id));

    $response->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'clients',
                'id' => (string) $client->id,
                'attributes' => [...$corrected, 'age' => 36, 'registered_on' => '2026-12-01'],
                'links' => ['self' => url('/api/clients/'.$client->id)],
            ],
            'links' => ['self' => url('/api/clients/'.$client->id)],
        ]);
    $this->getJson('/api/clients/'.$client->id)->assertJsonPath('data.attributes', [...$corrected, 'age' => 36, 'registered_on' => '2026-12-01']);
});

it('finds the client by the corrected name', function (): void {
    $client = Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['name' => 'Lucía Peña Ruiz']), $client->id))->assertOk();

    $this->getJson('/api/clients?filter[search]=pena')->assertJsonPath('data.0.id', (string) $client->id);
    $this->getJson('/api/clients?filter[search]=ortiz')->assertJsonCount(0, 'data');
});

it('lets an assistant correct clients only when their role can update them', function (): void {
    $client = Client::factory()->create();
    $before = $client->only(['name', 'phone']);
    $assistant = userWithRole(Role::Assistant);
    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.create');

    $this->actingAs($assistant->fresh())
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertForbidden();
    expect($client->fresh()?->only(['name', 'phone']))->toBe($before);

    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.update');

    $this->actingAs($assistant->fresh())
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertOk();
});

it('keeps guests and inactive users out', function (): void {
    $client = Client::factory()->create();

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))->assertUnauthorized();

    $this->actingAs(userWithRole(Role::Administrator, ['is_active' => false]))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertUnauthorized();
});

it('uses the same rules and messages as registering a client', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['name' => 'Lucía', 'phone' => '55123']), $client->id))
        ->assertJsonApiValidationErrors([
            'name' => 'Escribe nombre y apellido.',
            'phone' => 'El teléfono debe tener 10 dígitos.',
        ]);
});

it('only accepts a document about this same client', function (): void {
    $client = Client::factory()->create();
    $other = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $other->id))
        ->assertUnprocessable()
        ->assertJsonPath('errors.0.source.pointer', '/data/id')
        ->assertJsonPath('errors.0.detail', 'El id del documento debe ser «'.$client->id.'».');
    $this->patchJson('/api/clients/'.$client->id, document('users', clientAttributes(), $client->id))->assertUnprocessable();
    expect($other->fresh()?->name)->not->toBe('Lucía Fernández Ortiz');
});

it('says so when the client does not exist', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/999', document('clients', clientAttributes(), 999))
        ->assertNotFound();
});
