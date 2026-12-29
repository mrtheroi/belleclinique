<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\InventoryItem;
use App\Models\Service;
use App\Support\Pesos;
use Illuminate\Http\Request;

/** A service or a product as «Agregar servicio o producto» offers it. */
final class SaleOptionResource extends Resource
{
    public function __construct(private readonly Service|InventoryItem $option)
    {
        parent::__construct($option);
    }

    #[\Override]
    public function toId(Request $request): string
    {
        return ($this->option instanceof Service ? 'service-' : 'item-').$this->option->id;
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'sale-options';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $item = $this->option instanceof InventoryItem ? $this->option : null;

        return [
            'service_id' => $item === null ? (string) $this->option->id : null,
            'item_id' => $item === null ? null : (string) $item->id,
            'name' => $this->option->name,
            'price' => Pesos::fromCents((int) $this->option->price_cents),
            'unit' => $item?->unit,
            // Null for a service: there is no end to it.
            'available' => $item?->sellableStock(),
        ];
    }
}
