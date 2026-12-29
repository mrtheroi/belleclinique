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
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    $this->travelTo('2026-12-29 18:20:00');
    $this->admin = userWithRole(Role::Administrator, ['name' => 'Adriana Belmonte']);
    $this->register = CashRegister::factory()->for($this->admin, 'openedBy')->create();
    $this->client = Client::factory()->create();
    $this->filler = Service::factory()->create(['price_cents' => 580000]);
    $this->cream = InventoryItem::factory()->create(['type' => InventoryItemType::Retail, 'price_cents' => 48000]);
    $this->soon = InventoryLot::factory()->for($this->cream, 'item')->create(['expires_on' => '2026-12-29', 'quantity' => 2]);
    $this->late = InventoryLot::factory()->for($this->cream, 'item')->create(['expires_on' => '2027-10-01', 'quantity' => 5]);
    $this->sale = charge(['total' => 1440, 'lines' => [['item_id' => (string) $this->cream->id, 'quantity' => 3]]])->json('data.id');
});

function cancelSale(string $sale, mixed $reason = 'Se cobró dos veces', ?User $actor = null): TestResponse
{
    $test = test();

    return $test->actingAs($actor ?? $test->admin)->postJson("/api/sales/{$sale}/cancellation", document('sale-cancellations', ['reason' => $reason]));
}

it('cancels a sale saying who, when and why, and keeps it in the list', function (): void {
    $this->travelTo('2026-12-30 07:05:00');
    $cancellation = ['by_name' => 'Adriana Belmonte', 'on' => '2026-12-30', 'at' => '01:05', 'reason' => 'Se cobró dos veces'];

    cancelSale($this->sale, '  Se cobró   dos veces ')->assertOk()->assertJsonPath('data.type', 'sales')
        ->assertJsonPath('data.attributes.total', 1440)->assertJsonPath('data.attributes.cancellation', $cancellation);
    $this->getJson('/api/sales?filter[date]=2026-12-29')->assertJsonPath('data.0.attributes.cancellation', $cancellation);
});

it('puts the products back in the lots they came from, also if they expired meanwhile', function (): void {
    $this->travelTo('2026-12-30 18:00:00');
    cancelSale($this->sale)->assertOk();

    expect([$this->soon->refresh()->quantity, $this->late->refresh()->quantity, $this->cream->refresh()->revision])->toBe([2, 5, 2])
        ->and(InventoryMovement::query()->where('direction', 'in')->orderBy('id')->get(['inventory_lot_id', 'reason', 'quantity'])->toArray())->toBe([
            ['inventory_lot_id' => $this->soon->id, 'reason' => 'sale_cancelled', 'quantity' => 2],
            ['inventory_lot_id' => $this->late->id, 'reason' => 'sale_cancelled', 'quantity' => 1],
        ]);
});

it('cancels once: again it answers the same, and someone else is told', function (): void {
    cancelSale($this->sale)->assertOk();
    cancelSale($this->sale)->assertOk();
    expect($this->late->refresh()->quantity)->toBe(5);

    cancelSale($this->sale, 'Otro motivo')->assertJsonApiValidationErrors(['sale' => 'Esta venta ya está cancelada.']);
    cancelSale($this->sale, 'Se cobró dos veces', userWithRole(Role::Administrator))->assertJsonApiValidationErrors(['sale' => 'Esta venta ya está cancelada.']);
});

it('does not cancel once the register it was charged in is closed, even with another one open', function (): void {
    $this->register->forceFill(['is_open' => null])->save();
    CashRegister::factory()->create();

    cancelSale($this->sale)->assertJsonApiValidationErrors(['register' => 'La caja en la que se cobró ya está cerrada.']);
    expect($this->late->refresh()->quantity)->toBe(4);
});

it('asks for the reason', function (mixed $reason, string $message): void {
    cancelSale($this->sale, $reason)->assertJsonApiValidationErrors(['reason' => $message]);
    expect(Sale::query()->sole()->cancelled_at)->toBeNull();
})->with([
    'nothing' => ['  ', 'Escribe el motivo.'],
    'not a text' => [['x'], 'Escribe el motivo.'],
    'too long' => [str_repeat('a', 501), 'Escribe un motivo más corto.'],
]);

it('needs sales.delete, and the sale to exist', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    foreach (['sales.view', 'sales.create'] as $permission) {
        app(RolePermissionService::class)->grant($role, $permission);
    }
    $assistant = userWithRole(Role::Assistant);
    cancelSale($this->sale, actor: $assistant)->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.delete');
    cancelSale($this->sale, actor: $assistant)->assertOk();
    cancelSale('999999')->assertNotFound();
});
