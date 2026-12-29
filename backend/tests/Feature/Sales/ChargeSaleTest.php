<?php

declare(strict_types=1);

use App\Models\CashRegister;
use App\Models\Client;
use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\InventoryMovement;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use App\Modules\Inventory\Enums\InventoryItemType;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    $this->travelTo('2026-12-29 18:20:00');
    $this->admin = userWithRole(Role::Administrator);
    $this->register = CashRegister::factory()->for($this->admin, 'openedBy')->create();
    $this->client = Client::factory()->create(['name' => 'Renata Villalobos']);
    $this->filler = Service::factory()->create(['name' => 'Relleno de labios', 'area' => 'injectable', 'price_cents' => 580000]);
    $this->cream = InventoryItem::factory()->create(['name' => 'Crema hidratante 50 ml', 'type' => InventoryItemType::Retail, 'price_cents' => 48050]);
    $this->late = InventoryLot::factory()->for($this->cream, 'item')->create(['lot' => 'C-2', 'expires_on' => '2027-10-01', 'quantity' => 5]);
    $this->soon = InventoryLot::factory()->for($this->cream, 'item')->create(['lot' => 'C-1', 'expires_on' => '2026-12-29', 'quantity' => 2]);
    $this->expired = InventoryLot::factory()->for($this->cream, 'item')->create(['lot' => 'C-0', 'expires_on' => '2026-12-28', 'quantity' => 9]);
});

/**
 * @param  array<string, mixed>  $changes
 */
function charge(array $changes = [], ?User $actor = null): TestResponse
{
    $test = test();

    return $test->actingAs($actor ?? $test->admin)->postJson('/api/sales', document('sales', [
        'key' => (string) Str::uuid(),
        'client_id' => (string) $test->client->id,
        'payment_method' => 'card',
        'discount_percent' => 0,
        'total' => 5800,
        'lines' => [['service_id' => (string) $test->filler->id, 'quantity' => 1]],
        ...$changes,
    ]));
}

it('charges services and products and shows the sale', function (): void {
    charge([
        'discount_percent' => 10, 'total' => 6517.35, 'payment_method' => 'transfer',
        'lines' => [['service_id' => (string) $this->filler->id, 'quantity' => 1], ['item_id' => (string) $this->cream->id, 'quantity' => 3]],
    ])->assertCreated()->assertJsonPath('data.type', 'sales')->assertJsonPath('data.attributes', [
        'folio' => 'V-'.(1000 + Sale::query()->sole()->id),
        'sold_on' => '2026-12-29',
        'sold_at' => '12:20',
        'register_id' => (string) $this->register->id,
        'client_name' => 'Renata Villalobos',
        'payment_method' => 'transfer',
        'subtotal' => 7241.5,
        'discount_percent' => 10,
        'discount' => 724.15,
        'total' => 6517.35,
        'lines' => [
            ['name' => 'Relleno de labios', 'price' => 5800, 'quantity' => 1, 'is_product' => false],
            ['name' => 'Crema hidratante 50 ml', 'price' => 480.5, 'quantity' => 3, 'is_product' => true],
        ],
    ]);
});

it('takes the products from the lot that expires first, never from an expired one', function (): void {
    charge(['total' => 1441.5, 'lines' => [['item_id' => (string) $this->cream->id, 'quantity' => 3]]])->assertCreated();

    expect([$this->soon->refresh()->quantity, $this->late->refresh()->quantity, $this->expired->refresh()->quantity])->toBe([0, 4, 9])
        ->and($this->cream->refresh()->revision)->toBe(1)
        ->and(InventoryMovement::query()->orderBy('id')->get(['inventory_lot_id', 'direction', 'reason', 'quantity', 'registered_by_id'])->toArray())->toBe([
            ['inventory_lot_id' => $this->soon->id, 'direction' => 'out', 'reason' => 'sale', 'quantity' => 2, 'registered_by_id' => $this->admin->id],
            ['inventory_lot_id' => $this->late->id, 'direction' => 'out', 'reason' => 'sale', 'quantity' => 1, 'registered_by_id' => $this->admin->id],
        ]);
});

it('charges nothing when a product does not reach, and says how many are left', function (): void {
    $gone = InventoryItem::factory()->create(['type' => InventoryItemType::Retail, 'price_cents' => 100]);
    charge(['lines' => [
        ['service_id' => (string) $this->filler->id, 'quantity' => 1],
        ['item_id' => (string) $this->cream->id, 'quantity' => 8],
        ['item_id' => (string) $gone->id, 'quantity' => 1],
    ]])->assertJsonApiValidationErrors(['lines/1' => 'Solo quedan 7 piezas', 'lines/2' => 'Ya no hay']);

    expect(Sale::query()->count())->toBe(0)->and($this->soon->refresh()->quantity)->toBe(2);
});

it('says when only one is left', function (): void {
    $this->late->forceFill(['quantity' => 0])->save();
    $this->soon->forceFill(['quantity' => 1])->save();
    charge(['lines' => [['item_id' => (string) $this->cream->id, 'quantity' => 2]]])->assertJsonApiValidationErrors(['lines/0' => 'Solo queda 1']);
});

it('counts together the lines of one product', function (): void {
    $line = ['item_id' => (string) $this->cream->id, 'quantity' => 4];
    charge(['lines' => [$line, $line]])->assertJsonApiValidationErrors(['lines/1' => 'Solo quedan 7 piezas']);
});

it('does not charge what is no longer sold', function (): void {
    $this->filler->update(['is_active' => false]);
    $cabin = InventoryItem::factory()->create(['price_cents' => 100]);
    InventoryLot::factory()->for($cabin, 'item')->create();
    $this->cream->update(['price_cents' => null]);

    charge(['lines' => [
        ['service_id' => (string) $this->filler->id, 'quantity' => 1],
        ['item_id' => (string) $cabin->id, 'quantity' => 1],
        ['item_id' => (string) $this->cream->id, 'quantity' => 1],
        ['item_id' => '999999', 'quantity' => 1],
    ]])->assertJsonApiValidationErrors(array_fill_keys(['lines/0', 'lines/1', 'lines/2', 'lines/3'], 'Ya no se vende'));
});

it('does not charge another total than the one on screen', function (): void {
    $this->filler->update(['price_cents' => 600050]);

    charge()->assertJsonApiValidationErrors(['total' => 'Un precio cambió mientras cobrabas: ahora el total es $6,000.50. Revísalo antes de cobrar.']);
    expect(Sale::query()->count())->toBe(0);
});

it('charges once however many times the answer is lost, also after closing', function (): void {
    $sale = ['key' => (string) Str::uuid(), 'total' => 480.5, 'lines' => [['item_id' => (string) $this->cream->id, 'quantity' => 1]]];
    $folio = charge($sale)->assertCreated()->json('data.attributes.folio');
    $this->register->forceFill(['is_open' => null])->save();

    charge($sale)->assertOk()->assertJsonPath('data.attributes.folio', $folio);
    expect(Sale::query()->count())->toBe(1)->and($this->soon->refresh()->quantity)->toBe(1);
});

it('does not take a different sale for the one already charged', function (array $changes): void {
    $key = (string) Str::uuid();
    $folio = charge(['key' => $key])->assertCreated()->json('data.attributes.folio');

    charge(['key' => $key, ...$changes])->assertJsonApiValidationErrors(['key' => "Esta venta ya se cobró con el folio {$folio}. Revísala antes de cobrar otra."]);
    expect(Sale::query()->count())->toBe(1);
})->with([
    'another payment' => [['payment_method' => 'cash']],
    'another total' => [['discount_percent' => 5, 'total' => 5510]],
    'other lines' => [fn (): array => ['lines' => [['item_id' => (string) $this->cream->id, 'quantity' => 1]]]],
]);

it('does not take the same total with another discount for the one already charged', function (): void {
    $this->filler->update(['price_cents' => 1]);
    $key = (string) Str::uuid();
    $folio = charge(['key' => $key, 'total' => 0.01])->assertCreated()->json('data.attributes.folio');

    charge(['key' => $key, 'total' => 0.01, 'discount_percent' => 5])
        ->assertJsonApiValidationErrors(['key' => "Esta venta ya se cobró con el folio {$folio}. Revísala antes de cobrar otra."]);
});

it('needs an open register', function (): void {
    $this->register->forceFill(['is_open' => null])->save();

    charge()->assertJsonApiValidationErrors(['register' => 'La caja está cerrada. Ábrela para cobrar.']);
});

it('says what is wrong', function (array $changes, array $errors): void {
    charge($changes)->assertJsonApiValidationErrors($errors);
    expect(Sale::query()->count())->toBe(0);
})->with([
    'no patient' => [['client_id' => ''], ['client_id' => 'Elige un paciente.']],
    'unknown patient' => [['client_id' => '999999'], ['client_id' => 'Elige un paciente.']],
    'no lines' => [['lines' => []], ['lines' => 'Agrega un servicio o producto para cobrar.']],
    'lines in words' => [['lines' => 'x'], ['lines' => 'Agrega un servicio o producto para cobrar.']],
    'a line of nothing' => [['lines' => [['quantity' => 1]]], ['lines/0' => 'Elige un servicio o producto.']],
    'a line of both' => [['lines' => [['service_id' => '1', 'item_id' => '1', 'quantity' => 1]]], ['lines/0' => 'Elige un servicio o producto.']],
    'no quantity' => [['lines' => [['service_id' => '1', 'quantity' => 0]]], ['lines/0/quantity' => 'De 1 a 999.']],
    'a quantity that is not a number' => [['total' => 0, 'lines' => [['service_id' => '1', 'quantity' => true]]], ['lines/0/quantity' => 'De 1 a 999.']],
    'a service and something else' => [['lines' => [['service_id' => '1', 'item_id' => 'x', 'quantity' => 1]]], ['lines/0' => 'Elige un servicio o producto.']],
    'too many lines' => [['lines' => array_fill(0, 51, ['service_id' => '1', 'quantity' => 1])], ['lines' => 'Una venta lleva hasta 50 renglones.']],
    'another discount' => [['discount_percent' => 50], ['discount_percent' => 'Elige un descuento.']],
    'another payment' => [['payment_method' => 'check'], ['payment_method' => 'Elige una forma de pago.']],
    'no key' => [['key' => 'x'], ['key' => 'Falta la clave de la venta.']],
    'no total' => [['total' => null], ['total' => 'Falta el total que se veía en pantalla.']],
]);

it('keeps the name and price it was sold at', function (): void {
    charge()->assertCreated();
    $this->filler->update(['name' => 'Otro', 'price_cents' => 100]);

    $this->getJson('/api/sales')->assertJsonPath('data.0.attributes.lines.0.name', 'Relleno de labios')->assertJsonPath('data.0.attributes.lines.0.price', 5800);
});

it('lists the sales of a day on the clinic\'s calendar, the last one first', function (): void {
    $this->travelTo('2026-12-30 05:30:00');
    $first = charge()->json('data.id');
    $second = charge()->json('data.id');
    $this->travelTo('2026-12-30 06:30:00');
    $next = charge()->json('data.id');

    expect($this->getJson('/api/sales')->assertOk()->json('data.*.id'))->toBe([$next])
        ->and($this->getJson('/api/sales?filter[date]=2026-12-29')->json('data.*.id'))->toBe([$second, $first]);
    foreach (['ayer', '0000-01-01'] as $date) {
        $this->getJson("/api/sales?filter[date]={$date}")->assertUnprocessable();
    }
});

it('offers what can be sold now, with what is left of it', function (): void {
    Service::factory()->create(['is_active' => false]);
    InventoryItem::factory()->create(['price_cents' => 100]);
    $out = InventoryItem::factory()->create(['type' => InventoryItemType::Retail, 'price_cents' => 100]);
    InventoryLot::factory()->for($out, 'item')->create(['expires_on' => '2026-12-28']);

    $options = $this->actingAs($this->admin)->getJson('/api/sale-options')->assertOk()->json('data');
    expect(array_column($options, 'id'))->toBe(["service-{$this->filler->id}", "item-{$this->cream->id}"])
        ->and(array_column($options, 'attributes'))->toBe([
            ['service_id' => (string) $this->filler->id, 'item_id' => null, 'name' => 'Relleno de labios', 'price' => 5800, 'unit' => null, 'available' => null],
            ['service_id' => null, 'item_id' => (string) $this->cream->id, 'name' => 'Crema hidratante 50 ml', 'price' => 480.5, 'unit' => 'piezas', 'available' => 7],
        ]);
});

it('is seen with sales.view and charged with sales.create', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson('/api/sales')->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.view');
    $this->getJson('/api/sales')->assertOk();
    $this->getJson('/api/sale-options')->assertForbidden();
    charge([], $assistant)->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.create');
    $this->getJson('/api/sale-options')->assertOk();
    charge([], $assistant)->assertCreated();
});

it('never lets a sale be registered as a movement by hand', function (): void {
    foreach ([['out', 'sale'], ['in', 'sale_cancelled']] as [$direction, $reason]) {
        $this->actingAs($this->admin)->postJson("/api/inventory-items/{$this->cream->id}/movements", document('inventory-movements', [
            'direction' => $direction, 'reason' => $reason, 'quantity' => 1, 'revision' => 0, 'lot_id' => (string) $this->soon->id,
        ]))->assertJsonApiValidationErrors(['reason' => 'Elige un motivo.']);
    }
});
