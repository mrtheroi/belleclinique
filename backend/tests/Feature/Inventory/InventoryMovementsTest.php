<?php

declare(strict_types=1);

use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\InventoryMovement;
use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Enums\MovementReason;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    Carbon::setTestNow('2026-12-28 18:00:00');
    $this->admin = userWithRole(Role::Administrator);
    $this->item = InventoryItem::factory()->create(['unit' => 'viales']);
    $this->actingAs($this->admin);
});

function move(InventoryItem $item, array $attributes): TestResponse
{
    return test()->postJson("/api/inventory-items/{$item->id}/movements", document('inventory-movements', [
        'direction' => 'in', 'quantity' => 6, 'reason' => 'purchase', 'stock' => 0, ...$attributes,
    ]));
}

it('takes in a purchase with its lot, and keeps who registered it', function (): void {
    move($this->item, ['lot' => ' l-2291 ', 'expires_on' => '2027-03-14'])->assertCreated()
        ->assertJsonPath('data.type', 'inventory-items')
        ->assertJsonPath('data.attributes.stock', 6)
        ->assertJsonPath('data.attributes.lots.0.lot', 'L-2291')
        ->assertJsonPath('data.attributes.lots.0.expires_on', '2027-03-14');

    $movement = InventoryMovement::query()->sole();
    expect($movement->only('direction', 'quantity', 'reason', 'registered_by_id'))->toEqual([
        'direction' => MovementDirection::In, 'quantity' => 6,
        'reason' => MovementReason::Purchase, 'registered_by_id' => $this->admin->id,
    ]);
});

it('adds to the lot there is, and to what has no lot', function (): void {
    move($this->item, ['lot' => 'L-2291', 'expires_on' => '2027-03-14']);
    move($this->item, ['lot' => 'l-2291', 'quantity' => 2, 'stock' => 6])->assertCreated()->assertJsonPath('data.attributes.lots.0.quantity', 8);
    move($this->item, ['stock' => 8, 'quantity' => 1]);
    move($this->item, ['stock' => 9, 'quantity' => 1])->assertCreated()
        ->assertJsonPath('data.attributes.stock', 10)->assertJsonCount(2, 'data.attributes.lots');
});

it('does not mix two expiry dates in one lot', function (): void {
    move($this->item, ['lot' => 'L-2291', 'expires_on' => '2027-03-14']);
    move($this->item, ['lot' => 'L-2291', 'expires_on' => '2027-10-01', 'stock' => 6])
        ->assertJsonApiValidationErrors(['expires_on' => 'El lote L-2291 ya está registrado con otra caducidad: 14 mar 2027.']);
    expect(InventoryMovement::query()->count())->toBe(1);
});

it('completes the expiry of a lot that came in without it', function (): void {
    move($this->item, ['lot' => 'L-2291']);
    move($this->item, ['lot' => 'L-2291', 'expires_on' => '2027-03-14', 'stock' => 6])->assertCreated()
        ->assertJsonPath('data.attributes.lots.0.expires_on', '2027-03-14');
});

it('takes out of the lot chosen', function (): void {
    $first = InventoryLot::factory()->for($this->item, 'item')->create(['lot' => 'L-1', 'expires_on' => '2027-03-14', 'quantity' => 2]);
    $second = InventoryLot::factory()->for($this->item, 'item')->create(['lot' => 'L-2', 'expires_on' => '2027-10-01', 'quantity' => 6]);

    move($this->item, ['direction' => 'out', 'reason' => 'cabin_use', 'lot_id' => (string) $second->id, 'quantity' => 5, 'stock' => 8])
        ->assertCreated()->assertJsonPath('data.attributes.stock', 3);
    expect([$first->fresh()->quantity, $second->fresh()->quantity])->toBe([2, 1]);

    move($this->item, ['direction' => 'out', 'reason' => 'cabin_use', 'lot_id' => (string) $first->id, 'quantity' => 3, 'stock' => 3])
        ->assertJsonApiValidationErrors(['quantity' => 'Solo hay 2 viales.']);
    move($this->item, ['direction' => 'out', 'reason' => 'expired', 'lot_id' => (string) $first->id, 'quantity' => 2, 'stock' => 3])
        ->assertCreated()->assertJsonCount(1, 'data.attributes.lots');
});

it('refuses a movement when the stock is no longer the one on screen, so none counts twice', function (): void {
    $entry = ['lot' => 'L-2291', 'expires_on' => '2027-03-14'];
    move($this->item, $entry)->assertCreated();

    move($this->item, $entry)->assertJsonApiValidationErrors([
        'stock' => 'La existencia cambió mientras registrabas: ahora hay 6 viales. Revísala antes de volver a registrar.',
    ]);
    expect($this->item->lots()->sum('quantity'))->toEqual(6)->and(InventoryMovement::query()->count())->toBe(1);
});

it('says what is wrong', function (array $attributes, array $errors): void {
    move($this->item, $attributes)->assertJsonApiValidationErrors($errors);
    expect(InventoryMovement::query()->count())->toBe(0);
})->with([
    'zero' => [['quantity' => 0], ['quantity' => 'Escribe una cantidad entera mayor que cero.']],
    'a part' => [['quantity' => 1.5], ['quantity' => 'Escribe una cantidad entera mayor que cero.']],
    'neither in nor out' => [['direction' => 'sideways'], ['direction' => 'Elige entrada o salida.']],
    'a reason to take out, when taking in' => [['reason' => 'waste'], ['reason' => 'Elige un motivo.']],
    'a reason to take in, when taking out' => [['direction' => 'out', 'lot_id' => '1'], ['reason' => 'Elige un motivo.']],
    'out of no lot' => [['direction' => 'out', 'reason' => 'waste'], ['lot_id' => 'Elige un lote.']],
    'an expiry without its lot' => [['expires_on' => '2027-03-14'], ['lot' => 'Escribe el lote que caduca ese día.']],
    'a day that does not exist' => [['lot' => 'L-1', 'expires_on' => '2027-02-31'], ['expires_on' => 'Escribe una fecha válida.']],
    'something bought already expired' => [['lot' => 'L-1', 'expires_on' => '2026-12-27'], ['expires_on' => 'Esa caducidad ya pasó.']],
    'without what was on screen' => [['stock' => null], ['stock' => 'Falta la existencia que se veía en pantalla.']],
]);

it('lets a count find more of an expired lot', function (): void {
    move($this->item, ['reason' => 'recount', 'lot' => 'L-1', 'expires_on' => '2026-12-01'])->assertCreated();
});

it('does not take out of the lot of another article', function (): void {
    $lot = InventoryLot::factory()->create(['quantity' => 5]);
    move($this->item, ['direction' => 'out', 'reason' => 'waste', 'lot_id' => (string) $lot->id])
        ->assertJsonApiValidationErrors(['lot_id' => 'Elige un lote.']);
    expect($lot->fresh()->quantity)->toBe(5);
});
