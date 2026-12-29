<?php

declare(strict_types=1);

use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\User;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
});

function assistantWith(string ...$permissions): User
{
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)->grant($role, $permission);
    }

    return userWithRole(Role::Assistant);
}

it('adds an article, without stock until something comes in', function (): void {
    $this->actingAs($this->admin)
        ->postJson('/api/inventory-items', document('inventory-items', [
            'name' => '  Toxina   botulínica 100 U ', 'type' => 'injectable', 'unit' => ' viales ', 'minimum' => 4,
        ]))
        ->assertCreated()
        ->assertJsonPath('data.type', 'inventory-items')
        ->assertJsonPath('data.attributes', [
            'name' => 'Toxina botulínica 100 U', 'type' => 'injectable', 'unit' => 'viales', 'minimum' => 4, 'price' => null, 'revision' => 0, 'stock' => 0, 'lots' => [],
        ]);
});

it('says what is missing', function (array $attributes, array $errors): void {
    $this->actingAs($this->admin)
        ->postJson('/api/inventory-items', document('inventory-items', ['name' => 'Guantes', 'type' => 'cabin', 'unit' => 'cajas', 'minimum' => 6, ...$attributes]))
        ->assertJsonApiValidationErrors($errors);
    expect(InventoryItem::query()->count())->toBe(0);
})->with([
    'nothing' => [['name' => ' ', 'type' => '', 'unit' => '', 'minimum' => ''], [
        'name' => 'Escribe el nombre del artículo.', 'type' => 'Elige un tipo.', 'unit' => 'Escribe la unidad.', 'minimum' => 'Escribe un número entero, desde cero.',
    ]],
    'unknown type' => [['type' => 'other'], ['type' => 'Elige un tipo.']],
    'negative minimum' => [['minimum' => -1], ['minimum' => 'Escribe un número entero, desde cero.']],
    'too high a minimum' => [['minimum' => 100001], ['minimum' => 'Escribe un mínimo menor.']],
    'too long a unit' => [['unit' => str_repeat('a', 51)], ['unit' => 'Escribe una unidad más corta.']],
    'negative price' => [['price' => -1], ['price' => 'De $0 a $1,000,000.']],
    'too high a price' => [['price' => 1000001], ['price' => 'De $0 a $1,000,000.']],
    'less than a cent' => [['price' => 10.505], ['price' => 'Escribe un precio válido, en pesos.']],
    'a price in words' => [['price' => 'mucho'], ['price' => 'Escribe un precio válido, en pesos.']],
    'part of a unit' => [['minimum' => 1.5], ['minimum' => 'Escribe un número entero, desde cero.']],
]);

it('keeps what an article is sold at, until it is no longer sold', function (): void {
    $this->actingAs($this->admin);
    $id = $this->postJson('/api/inventory-items', document('inventory-items', ['name' => 'Protector solar', 'type' => 'retail', 'unit' => 'piezas', 'minimum' => 3, 'price' => 620.5]))
        ->assertCreated()->assertJsonPath('data.attributes.price', 620.5)->json('data.id');

    $this->patchJson("/api/inventory-items/{$id}", document('inventory-items', ['minimum' => 5], $id))
        ->assertOk()->assertJsonPath('data.attributes.price', 620.5);
    $this->patchJson("/api/inventory-items/{$id}", document('inventory-items', ['price' => 650], $id))
        ->assertOk()->assertJsonPath('data.attributes.price', 650);
    $this->patchJson("/api/inventory-items/{$id}", document('inventory-items', ['price' => null], $id))
        ->assertOk()->assertJsonPath('data.attributes.price', null);
});

it('does not repeat a name, whatever its capitals and accents, but lets an article keep its own', function (): void {
    $item = InventoryItem::factory()->create(['name' => 'Ácido hialurónico']);
    $other = InventoryItem::factory()->create(['name' => 'Guantes']);
    $this->actingAs($this->admin);

    $taken = ['name' => 'Ya hay un artículo con ese nombre.'];
    $this->postJson('/api/inventory-items', document('inventory-items', ['name' => 'acido HIALURONICO', 'type' => 'cabin', 'unit' => 'x', 'minimum' => 1]))
        ->assertJsonApiValidationErrors($taken);
    $this->patchJson("/api/inventory-items/{$other->id}", document('inventory-items', ['name' => 'acido hialuronico'], $other->id))
        ->assertJsonApiValidationErrors($taken);
    $this->patchJson("/api/inventory-items/{$item->id}", document('inventory-items', ['name' => 'Acido hialurónico', 'minimum' => 9], $item->id))
        ->assertOk()->assertJsonPath('data.attributes.name', 'Acido hialurónico')->assertJsonPath('data.attributes.minimum', 9)
        ->assertJsonPath('data.attributes.unit', $item->unit);
});

it('tells apart names that differ in a symbol', function (): void {
    InventoryItem::factory()->create(['name' => 'Jeringa ½ ml']);
    $this->actingAs($this->admin)
        ->postJson('/api/inventory-items', document('inventory-items', ['name' => 'Jeringa ¼ ml', 'type' => 'cabin', 'unit' => 'piezas', 'minimum' => 1]))
        ->assertCreated();
});

it('takes as one the names nobody can tell apart', function (string $name): void {
    InventoryItem::factory()->create(['name' => 'Gasa estéril']);
    $this->actingAs($this->admin)
        ->postJson('/api/inventory-items', document('inventory-items', ['name' => $name, 'type' => 'cabin', 'unit' => 'piezas', 'minimum' => 1]))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un artículo con ese nombre.']);
})->with(['a control character' => ["Gasa \0 estéril"], 'a zero-width space' => ["Gasa est\u{200B}éril"]]);

it('says a name is taken also when someone else took it a moment before', function (): void {
    $item = InventoryItem::factory()->create(['name' => 'Gasas']);
    // Someone else adds it after the name was checked and before it is kept.
    InventoryItem::saving(function (InventoryItem $saving): void {
        if ($saving->name === 'Guantes' && DB::table('inventory_items')->where('search_name', 'guantes')->doesntExist()) {
            DB::table('inventory_items')->insert(['name' => 'Guantes', 'search_name' => 'guantes', 'type' => 'cabin', 'unit' => 'cajas', 'minimum' => 1]);
        }
    });
    $taken = ['name' => 'Ya hay un artículo con ese nombre.'];
    $this->actingAs($this->admin)
        ->postJson('/api/inventory-items', document('inventory-items', ['name' => 'Guantes', 'type' => 'cabin', 'unit' => 'cajas', 'minimum' => 1]))
        ->assertJsonApiValidationErrors($taken);

    DB::table('inventory_items')->where('search_name', 'guantes')->delete();
    $this->patchJson("/api/inventory-items/{$item->id}", document('inventory-items', ['name' => 'Guantes'], $item->id))
        ->assertJsonApiValidationErrors($taken);
});

it('lists the articles by name with the lots that are left, the first to expire first', function (): void {
    $toxin = InventoryItem::factory()->create(['name' => 'Toxina']);
    InventoryItem::factory()->create(['name' => 'Ácido']);
    $late = InventoryLot::factory()->for($toxin, 'item')->create(['lot' => 'L-2350', 'expires_on' => '2027-10-01', 'quantity' => 6]);
    $none = InventoryLot::factory()->for($toxin, 'item')->create(['lot' => null, 'expires_on' => null, 'quantity' => 1]);
    $soon = InventoryLot::factory()->for($toxin, 'item')->create(['lot' => 'L-2291', 'expires_on' => '2027-03-14', 'quantity' => 2]);
    InventoryLot::factory()->for($toxin, 'item')->create(['lot' => 'L-0001', 'expires_on' => '2027-01-01', 'quantity' => 0]);

    $data = $this->actingAs($this->admin)->getJson('/api/inventory-items')->assertOk()->json('data');
    expect(array_column(array_column($data, 'attributes'), 'name'))->toBe(['Ácido', 'Toxina'])
        ->and($data[1]['attributes']['stock'])->toBe(9)
        ->and($data[1]['attributes']['lots'])->toBe([
            ['id' => (string) $soon->id, 'lot' => 'L-2291', 'expires_on' => '2027-03-14', 'quantity' => 2],
            ['id' => (string) $late->id, 'lot' => 'L-2350', 'expires_on' => '2027-10-01', 'quantity' => 6],
            ['id' => (string) $none->id, 'lot' => null, 'expires_on' => null, 'quantity' => 1],
        ]);
});

it('asks for each permission', function (): void {
    $item = InventoryItem::factory()->create();
    $new = document('inventory-items', ['name' => 'Gel', 'type' => 'cabin', 'unit' => 'garrafas', 'minimum' => 1]);
    $change = document('inventory-items', ['minimum' => 2], $item->id);
    $entry = document('inventory-movements', ['direction' => 'in', 'quantity' => 1, 'reason' => 'purchase', 'revision' => 0]);

    $this->getJson('/api/inventory-items')->assertUnauthorized();
    $this->actingAs(assistantWith('clients.view'))->getJson('/api/inventory-items')->assertForbidden();

    $this->actingAs(assistantWith('inventory.view'))->getJson('/api/inventory-items')->assertOk();
    $this->postJson('/api/inventory-items', $new)->assertForbidden();
    $this->patchJson("/api/inventory-items/{$item->id}", $change)->assertForbidden();
    $this->postJson("/api/inventory-items/{$item->id}/movements", $entry)->assertForbidden();

    $this->actingAs(assistantWith('inventory.create'))->postJson('/api/inventory-items', $new)->assertCreated();
    $this->patchJson("/api/inventory-items/{$item->id}", $change)->assertForbidden();

    $this->actingAs(assistantWith('inventory.update'))->patchJson("/api/inventory-items/{$item->id}", $change)->assertOk();
    $this->postJson("/api/inventory-items/{$item->id}/movements", $entry)->assertCreated();
});
