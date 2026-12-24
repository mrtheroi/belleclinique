<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
});

it('lists the clients alphabetically, a page at a time, with the total in meta', function (): void {
    Client::factory()->create(['name' => 'Sofía Herrera']);
    Client::factory()->create(['name' => 'Ana López']);
    Client::factory()->create(['name' => 'Mariana Ruiz']);

    $response = $this->actingAs($this->admin)
        ->getJson('/api/clients?page[size]=2')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('meta.page', ['current_page' => 1, 'per_page' => 2, 'from' => 1, 'to' => 2, 'total' => 3, 'last_page' => 2])
        ->assertJsonPath('data.0.type', 'clients');

    expect(collect($response->json('data'))->pluck('attributes.name')->all())->toBe(['Ana López', 'Mariana Ruiz']);
});

it('lets an assistant see the clients only when their role can view them', function (): void {
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson('/api/clients')->assertForbidden();

    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.view');

    $this->actingAs($assistant->fresh())->getJson('/api/clients')->assertOk();
});

it('finds clients by any part of the name, ignoring accents and capitals, or by phone', function (string $search, array $expected): void {
    Client::factory()->create(['name' => 'Lucía Fernández Ortiz', 'phone' => '5512345678']);
    Client::factory()->create(['name' => 'Ana López', 'phone' => '3398765432']);

    $response = $this->actingAs($this->admin)
        ->getJson('/api/clients?filter[search]='.urlencode($search))
        ->assertOk();

    expect(collect($response->json('data'))->pluck('attributes.name')->all())->toBe($expected);
})->with([
    'first name without accent' => ['lucia', ['Lucía Fernández Ortiz']],
    'last name in capitals' => ['FERNANDEZ', ['Lucía Fernández Ortiz']],
    'with accent' => ['lópez', ['Ana López']],
    'phone start' => ['5512', ['Lucía Fernández Ortiz']],
    'phone with spaces' => ['339 876', ['Ana López']],
    'nobody' => ['Mariana', []],
    'blank shows everyone' => ['  ', ['Ana López', 'Lucía Fernández Ortiz']],
    'name with a number is still a name search' => ['lucia 33', []],
    'percent is a plain character' => ['%', []],
    'underscore is a plain character' => ['_', []],
]);

it('treats % and _ inside a name as plain characters', function (): void {
    Client::factory()->create(['name' => 'Ana_María López']);
    Client::factory()->create(['name' => 'Anaxmaría Ruiz']);

    $response = $this->actingAs($this->admin)->getJson('/api/clients?filter[search]=ana_mar')->assertOk();

    expect(collect($response->json('data'))->pluck('attributes.name')->all())->toBe(['Ana_María López']);
});
