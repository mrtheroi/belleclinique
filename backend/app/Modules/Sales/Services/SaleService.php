<?php

declare(strict_types=1);

namespace App\Modules\Sales\Services;

use App\Models\CashRegister;
use App\Models\Client;
use App\Models\InventoryItem;
use App\Models\Sale;
use App\Models\SaleLine;
use App\Models\Service;
use App\Models\User;
use App\Modules\Inventory\Enums\InventoryItemType;
use App\Modules\Inventory\Services\InventoryService;
use App\Support\Pesos;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as BaseCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class SaleService
{
    /** What a sale is shown with. */
    private const array SHOWN = ['client', 'lines', 'cancelledBy'];

    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * The sales of a day, the last one first.
     *
     * @return Collection<int, Sale>
     */
    public function day(string $day): Collection
    {
        return Sale::query()->with(self::SHOWN)->whereDate('sold_on', $day)->orderByDesc('id')->get();
    }

    /**
     * What can be sold now: the services on offer, then the products with a price and something left.
     *
     * @return BaseCollection<int, Service|InventoryItem>
     */
    public function options(): BaseCollection
    {
        $services = Service::query()->where('is_active', true)->orderBy('search_name')->get();
        $products = InventoryItem::query()->with('availableLots')
            ->where('type', InventoryItemType::Retail)->whereNotNull('price_cents')->orderBy('search_name')->get()
            ->filter(fn (InventoryItem $item): bool => $item->sellableStock() > 0);

        return collect([...$services->all(), ...$products->all()]);
    }

    /**
     * Charges it whole or not at all. Sales go one at a time, each one holding the register: that way the same sale sent
     * twice is found instead of charged again, and none gets into a register that is being closed.
     */
    public function charge(SaleDraft $draft, User $actor): Sale
    {
        return DB::transaction(function () use ($draft, $actor): Sale {
            $register = CashRegister::query()->where('is_open', true)->lockForNoKeyUpdate()->first();
            $charged = Sale::query()->with(self::SHOWN)->where('key', $draft->key)->first();
            if ($charged !== null) {
                return $this->sameSale($charged, $draft);
            }
            if ($register === null) {
                throw ValidationException::withMessages(['register' => 'La caja está cerrada. Ábrela para cobrar.']);
            }

            $things = $this->thingsToSell($draft);
            $subtotal = 0;
            foreach ($draft->lines as $index => $line) {
                $subtotal += (int) $things[$index]->price_cents * $line['quantity'];
            }
            $total = $subtotal - (int) round($subtotal * $draft->discountPercent / 100);
            if ($total !== $draft->totalCents) {
                throw ValidationException::withMessages([
                    'total' => 'Un precio cambió mientras cobrabas: ahora el total es '.Pesos::format($total).'. Revísalo antes de cobrar.',
                ]);
            }

            $sale = new Sale;
            $sale->key = $draft->key;
            $sale->cash_register_id = $register->id;
            $sale->client_id = $draft->client->id;
            $sale->setAttribute('sold_on', Client::clinicToday());
            $sale->payment_method = $draft->paymentMethod;
            $sale->subtotal_cents = $subtotal;
            $sale->discount_percent = $draft->discountPercent;
            $sale->total_cents = $total;
            $sale->charged_by_id = $actor->id;
            $sale->save();

            foreach ($draft->lines as $index => $line) {
                $this->addLine($sale, $things[$index], $line['quantity'], $actor);
            }

            return $sale->load(self::SHOWN);
        });
    }

    /**
     * It stays, but no longer counts, and its products go back to the lots they came from. Only while its register is
     * open: a cut never changes afterwards.
     */
    public function cancel(Sale $sale, string $reason, User $actor): Sale
    {
        return DB::transaction(function () use ($sale, $reason, $actor): Sale {
            // The register first, as when charging: only one thing at a time happens in it.
            $register = CashRegister::query()->lockForNoKeyUpdate()->findOrFail($sale->cash_register_id);
            $sale = Sale::query()->with(self::SHOWN)->findOrFail($sale->id);
            if ($sale->cancelled_at !== null) {
                // The same cancellation sent again after losing the answer.
                if ($sale->cancelled_by_id === $actor->id && $sale->cancellation_reason === $reason) {
                    return $sale;
                }
                throw ValidationException::withMessages(['sale' => 'Esta venta ya está cancelada.']);
            }
            if ($register->is_open !== true) {
                throw ValidationException::withMessages(['register' => 'La caja en la que se cobró ya está cerrada.']);
            }

            $this->inventory->putBack($sale->lines, $actor);
            $sale->cancelled_at = now();
            $sale->cancelled_by_id = $actor->id;
            $sale->cancellation_reason = $reason;
            $sale->save();

            return $sale->load(self::SHOWN);
        });
    }

    /**
     * The one already charged, when what was sent again is the same.
     */
    private function sameSale(Sale $sale, SaleDraft $draft): Sale
    {
        $lines = $sale->lines->map(fn (SaleLine $line): array => [
            'service_id' => $line->service_id, 'item_id' => $line->inventory_item_id, 'quantity' => $line->quantity,
        ])->all();

        if ($sale->client_id !== $draft->client->id || $sale->payment_method !== $draft->paymentMethod
            || $sale->discount_percent !== $draft->discountPercent || $sale->total_cents !== $draft->totalCents || $lines !== $draft->lines) {
            throw ValidationException::withMessages([
                'key' => "Esta venta ya se cobró con el folio {$sale->folio()}. Revísala antes de cobrar otra.",
            ]);
        }

        return $sale;
    }

    /**
     * The service or product of each line, once all of them can be sold. The products stay locked until the sale is kept.
     *
     * @return list<Service|InventoryItem>
     */
    private function thingsToSell(SaleDraft $draft): array
    {
        $services = Service::query()->whereIn('id', array_filter(array_column($draft->lines, 'service_id')))
            ->where('is_active', true)->get()->keyBy('id');
        $items = InventoryItem::query()->whereIn('id', array_filter(array_column($draft->lines, 'item_id')))
            ->where('type', InventoryItemType::Retail)->whereNotNull('price_cents')
            ->orderBy('id')->lockForNoKeyUpdate()->get()->load('availableLots')->keyBy('id');

        $things = [];
        $asked = [];
        $errors = [];
        foreach ($draft->lines as $index => $line) {
            $thing = $line['service_id'] !== null ? $services->get($line['service_id']) : $items->get($line['item_id']);
            if ($thing === null) {
                $errors["lines.{$index}"] = 'Ya no se vende';

                continue;
            }
            if ($thing instanceof InventoryItem) {
                $asked[$thing->id] = ($asked[$thing->id] ?? 0) + $line['quantity'];
                $left = $thing->sellableStock();
                if ($asked[$thing->id] > $left) {
                    $errors["lines.{$index}"] = match ($left) {
                        0 => 'Ya no hay',
                        1 => 'Solo queda 1',
                        default => "Solo quedan {$left} {$thing->unit}",
                    };
                }
            }
            $things[] = $thing;
        }

        return $errors === [] ? $things : throw ValidationException::withMessages($errors);
    }

    private function addLine(Sale $sale, Service|InventoryItem $thing, int $quantity, User $actor): void
    {
        $line = new SaleLine;
        $line->sale_id = $sale->id;
        $line->service_id = $thing instanceof Service ? $thing->id : null;
        $line->inventory_item_id = $thing instanceof InventoryItem ? $thing->id : null;
        $line->name = $thing->name;
        $line->area = $thing instanceof Service ? $thing->area : null;
        $line->price_cents = (int) $thing->price_cents;
        $line->quantity = $quantity;
        $line->save();

        if ($thing instanceof InventoryItem) {
            $this->inventory->sell($thing, $line, $actor);
        }
    }
}
