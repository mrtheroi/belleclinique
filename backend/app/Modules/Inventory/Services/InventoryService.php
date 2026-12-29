<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Services;

use App\Models\Client;
use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\InventoryMovement;
use App\Models\SaleLine;
use App\Models\User;
use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Enums\MovementReason;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;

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
        return $this->withFreeName(fn (): InventoryItem => InventoryItem::query()->create($item));
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    public function correct(InventoryItem $item, array $changes): InventoryItem
    {
        return $this->withFreeName(function () use ($item, $changes): InventoryItem {
            $item->update($changes);

            return $item;
        });
    }

    /**
     * The name was free when it was checked, but someone else may have taken it a moment before keeping it.
     *
     * @param  Closure(): InventoryItem  $keep
     */
    private function withFreeName(Closure $keep): InventoryItem
    {
        try {
            return $keep();
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['name' => 'Ya hay un artículo con ese nombre.']);
        }
    }

    /**
     * @param  int  $seenRevision  the one of the article on screen
     */
    public function takeIn(InventoryItem $item, User $actor, MovementReason $reason, int $quantity, int $seenRevision, ?string $lotName, ?string $expiresOn): InventoryItem
    {
        return $this->register($item, $seenRevision, function (InventoryItem $item) use ($actor, $reason, $quantity, $lotName, $expiresOn): void {
            $lot = $item->lots()->where('lot', $lotName)->first();
            if ($lot === null) {
                $lot = new InventoryLot;
                $lot->inventory_item_id = $item->id;
                $lot->lot = $lotName;
                $lot->quantity = 0;
            }
            // An empty lot takes the new one: it is how a mistyped expiry is put right.
            if ($lot->quantity > 0 && $expiresOn !== null && $lot->expires_on !== null && $lot->expires_on->toDateString() !== $expiresOn) {
                $registered = str_replace('.', '', $lot->expires_on->settings(['locale' => 'es'])->isoFormat('D MMM YYYY'));
                throw ValidationException::withMessages(['expires_on' => "El lote {$lotName} ya está registrado con otra caducidad: {$registered}."]);
            }
            if ($expiresOn !== null) {
                $lot->setAttribute('expires_on', $expiresOn);
            }
            if ($reason === MovementReason::Purchase && $lot->expires_on?->lt(Client::clinicToday())) {
                throw ValidationException::withMessages(['expires_on' => 'Esa caducidad ya pasó.']);
            }
            $lot->quantity += $quantity;
            $lot->save();

            $this->keep($lot, $actor, MovementDirection::In, $reason, $quantity);
        });
    }

    /**
     * @param  int  $seenRevision  the one of the article on screen
     */
    public function takeOut(InventoryItem $item, User $actor, MovementReason $reason, int $quantity, int $seenRevision, int $lotId): InventoryItem
    {
        return $this->register($item, $seenRevision, function (InventoryItem $item) use ($actor, $reason, $quantity, $lotId): void {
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
     * Takes out what a line of a sale sold, first from the lot that expires first. The article must be locked, with
     * enough left.
     */
    public function sell(InventoryItem $item, SaleLine $line, User $actor): void
    {
        $left = $line->quantity;
        foreach ($item->sellableLots() as $lot) {
            $taken = min($left, $lot->quantity);
            if ($taken === 0) {
                break;
            }
            $lot->quantity -= $taken;
            $lot->save();
            $this->keep($lot, $actor, MovementDirection::Out, MovementReason::Sale, $taken, $line);
            $left -= $taken;
        }
        if ($left > 0) {
            throw new LogicException("Article {$item->id} does not have enough left to sell.");
        }
        $item->revision++;
        $item->save();
    }

    /**
     * Puts back what these lines of a sale took out, each thing in the lot it came from.
     *
     * @param  Collection<int, SaleLine>  $lines
     */
    public function putBack(Collection $lines, User $actor): void
    {
        // In the same order as when selling, so two at once never wait for each other.
        $items = InventoryItem::query()->whereIn('id', $lines->pluck('inventory_item_id')->filter())
            ->orderBy('id')->lockForNoKeyUpdate()->get();
        foreach ($lines as $line) {
            $sold = InventoryMovement::query()->where('sale_line_id', $line->id)->where('reason', MovementReason::Sale)->orderBy('id')->get();
            foreach ($sold as $movement) {
                $lot = InventoryLot::query()->findOrFail($movement->inventory_lot_id);
                $lot->quantity += $movement->quantity;
                $lot->save();
                $this->keep($lot, $actor, MovementDirection::In, MovementReason::SaleCancelled, $movement->quantity, $line);
            }
        }
        foreach ($items as $item) {
            $item->revision++;
            $item->save();
        }
    }

    /**
     * One movement of an article at a time, and only over the article as the person was looking at it: two people at
     * once, or a retry after losing the answer, would count twice.
     *
     * @param  Closure(InventoryItem): void  $move
     */
    private function register(InventoryItem $item, int $seenRevision, Closure $move): InventoryItem
    {
        return DB::transaction(function () use ($item, $seenRevision, $move): InventoryItem {
            $item = InventoryItem::query()->lockForNoKeyUpdate()->findOrFail($item->id);
            if ($item->revision !== $seenRevision) {
                $stock = (int) $item->lots()->sum('quantity');
                throw ValidationException::withMessages([
                    'revision' => "La existencia cambió mientras registrabas: ahora hay {$stock} {$item->unit}. Revísala antes de volver a registrar.",
                ]);
            }
            $move($item);
            $item->revision++;
            $item->save();

            return $item->load('availableLots');
        });
    }

    private function keep(InventoryLot $lot, User $actor, MovementDirection $direction, MovementReason $reason, int $quantity, ?SaleLine $line = null): void
    {
        $movement = new InventoryMovement;
        $movement->inventory_lot_id = $lot->id;
        $movement->direction = $direction;
        $movement->reason = $reason;
        $movement->quantity = $quantity;
        $movement->registered_by_id = $actor->id;
        $movement->sale_line_id = $line?->id;
        $movement->save();
    }
}
