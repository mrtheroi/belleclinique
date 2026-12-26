<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

it('puts a client in the charge of a specialist and records who moved her', function (): void {
    $client = Client::query()->create(clientAttributes());
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    $mariana->specialist()->create(['areas' => ['injectable'], 'room' => 'Consultorio 1']);
    $secretary = userWithRole(Role::Administrator, ['name' => 'Ana Torres']);

    $this->actingAs($secretary)
        ->postJson('/api/clients/'.$client->id.'/specialist-changes', document('specialist-changes', ['specialist_id' => (string) $mariana->id]))
        ->assertCreated()
        ->assertJsonPath('data.type', 'specialist-changes')
        ->assertJsonPath('data.attributes.from_name', null)
        ->assertJsonPath('data.attributes.to_name', 'Dra. Mariana Ortega')
        ->assertJsonPath('data.attributes.moved_by_name', 'Ana Torres');

    $this->getJson('/api/clients/'.$client->id)
        ->assertJsonPath('data.attributes.specialist', ['id' => (string) $mariana->id, 'name' => 'Dra. Mariana Ortega']);
});

it('lists clients with their specialist without one query per client', function (): void {
    $mariana = userWithRole(Role::Specialist, ['name' => 'Dra. Mariana Ortega']);
    foreach (['Ana', 'Berta', 'Carla', 'Diana'] as $name) {
        $client = Client::factory()->create(['name' => $name]);
        $client->specialist_id = $mariana->id;
        $client->save();
    }
    $this->actingAs(userWithRole(Role::Administrator));

    DB::enableQueryLog();
    $this->getJson('/api/clients')->assertOk()->assertJsonPath('data.3.attributes.specialist.name', 'Dra. Mariana Ortega');

    expect(collect(DB::getQueryLog())->filter(fn (array $q): bool => str_contains($q['query'], 'from "users"'))->count())->toBe(1);
});
