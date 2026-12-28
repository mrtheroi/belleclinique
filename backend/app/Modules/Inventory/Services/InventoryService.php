<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Services;

use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\InventoryMovement;
use App\Models\User;
use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Enums\MovementReason;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class InventoryService
{
    /**
     * Every article by name, with the lots that have something left.
     *
     * @return Collection<int, InventoryItem>
     */
    public function list(): Collection
    {
        return InventoryItem::query()->with('availableLots')->orderBy('search_name')->orderBy('id')->get();
    }

    /**
     * @param  array<string, mixed>  $item
     */
    public function add(array $item): InventoryItem
    {
        return InventoryItem::query()->create($item);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    public function correct(InventoryItem $item, array $changes): InventoryItem
    {
        $item->update($changes);

        return $item;
    }

    /**
     * @param  int  $seenStock  how much there was on screen
     */
    public function takeIn(InventoryItem $item, User $actor, MovementReason $reason, int $quantity, int $seenStock, ?string $lotName, ?string $expiresOn): InventoryItem
    {
        return $this->register($item, $seenStock, function (InventoryItem $item) use ($actor, $reason, $quantity, $lotName, $expiresOn): void {
            $lot = $item->lots()->where('lot', $lotName)->first();
            if ($lot === null) {
                $lot = new InventoryLot;
                $lot->inventory_item_id = $item->id;
                $lot->lot = $lotName;
                $lot->quantity = 0;
            }
            if ($expiresOn !== null && $lot->expires_on !== null && $lot->expires_on->toDateString() !== $expiresOn) {
                $registered = str_replace('.', '', $lot->expires_on->settings(['locale' => 'es'])->isoFormat('D MMM YYYY'));
                throw ValidationException::withMessages(['expires_on' => "El lote {$lotName} ya está registrado con otra caducidad: {$registered}."]);
            }
            if ($expiresOn !== null) {
                $lot->setAttribute('expires_on', $expiresOn);
            }
            $lot->quantity += $quantity;
            $lot->save();

            $this->keep($lot, $actor, MovementDirection::In, $reason, $quantity);
        });
    }

    /**
     * @param  int  $seenStock  how much there was on screen
     */
    public function takeOut(InventoryItem $item, User $actor, MovementReason $reason, int $quantity, int $seenStock, int $lotId): InventoryItem
    {
        return $this->register($item, $seenStock, function (InventoryItem $item) use ($actor, $reason, $quantity, $lotId): void {
            $lot = $item->lots()->find($lotId) ?? throw ValidationException::withMessages(['lot_id' => 'Elige un lote.']);
            if ($quantity > $lot->quantity) {
                throw ValidationException::withMessages(['quantity' => "Solo hay {$lot->quantity} {$item->unit}."]);
            }
            $lot->quantity -= $quantity;
            $lot->save();

            $this->keep($lot, $actor, MovementDirection::Out, $reason, $quantity);
        });
    }

    /**
     * One movement of an article at a time, and only over the stock the person was looking at: two people at once, or
     * a retry after losing the answer, would count twice.
     *
     * @param  Closure(InventoryItem): void  $move
     */
    private function register(InventoryItem $item, int $seenStock, Closure $move): InventoryItem
    {
        return DB::transaction(function () use ($item, $seenStock, $move): InventoryItem {
            $item = InventoryItem::query()->lockForNoKeyUpdate()->findOrFail($item->id);
            $stock = (int) $item->lots()->sum('quantity');
            if ($stock !== $seenStock) {
                throw ValidationException::withMessages([
                    'stock' => "La existencia cambió mientras registrabas: ahora hay {$stock} {$item->unit}. Revísala antes de volver a registrar.",
                ]);
            }
            $move($item);

            return $item->load('availableLots');
        });
    }

    private function keep(InventoryLot $lot, User $actor, MovementDirection $direction, MovementReason $reason, int $quantity): void
    {
        $movement = new InventoryMovement;
        $movement->inventory_lot_id = $lot->id;
        $movement->direction = $direction;
        $movement->reason = $reason;
        $movement->quantity = $quantity;
        $movement->registered_by_id = $actor->id;
        $movement->save();
    }
}
