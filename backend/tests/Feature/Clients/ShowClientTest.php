<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Users\Enums\Role;

it('shows one client with their personal data', function (): void {
    $client = Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/clients/'.$client->id)
        ->assertOk()
        ->assertJsonPath('data.id', (string) $client->id)
        ->assertJsonPath('data.attributes.name', 'Lucía Fernández Ortiz')
        ->assertJsonPath('data.links.self', url('/api/clients/'.$client->id));
});

it('keeps a client away from an assistant whose role cannot view clients', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/clients/'.$client->id)->assertForbidden();
});

it('answers 404 for a client that does not exist', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/999')->assertNotFound();
});
