<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\InventoryItem;
use App\Models\InventoryLot;
use Illuminate\Http\Request;

final class InventoryItemResource extends Resource
{
    public function __construct(private readonly InventoryItem $item)
    {
        parent::__construct($item);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'inventory-items';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $cents = $this->item->price_cents;

        return [
            'name' => $this->item->name,
            'type' => $this->item->type->value,
            'unit' => $this->item->unit,
            'minimum' => $this->item->minimum,
            // Pesos, as the clinic writes them: 480 or 620.5.
            'price' => $cents !== null && $cents % 100 === 0 ? intdiv($cents, 100) : ($cents === null ? null : $cents / 100),
            'revision' => $this->item->revision,
            'stock' => $this->item->availableLots->sum(fn (InventoryLot $lot): int => $lot->quantity),
            'lots' => $this->item->availableLots->map(fn (InventoryLot $lot): array => [
                'id' => (string) $lot->id,
                'lot' => $lot->lot,
                'expires_on' => $lot->expires_on?->toDateString(),
                'quantity' => $lot->quantity,
            ])->all(),
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/inventory-items/'.$this->item->id)];
    }
}
