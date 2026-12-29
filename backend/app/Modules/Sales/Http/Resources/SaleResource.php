<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Client;
use App\Models\Sale;
use App\Models\SaleLine;
use App\Support\Pesos;
use Illuminate\Http\Request;

final class SaleResource extends Resource
{
    public function __construct(private readonly Sale $sale)
    {
        parent::__construct($sale);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'sales';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $sale = $this->sale;
        $cancelled = $sale->cancelled_at?->copy()->setTimezone(Client::clinicTimezone());

        return [
            'folio' => $sale->folio(),
            'sold_on' => $sale->sold_on->toDateString(),
            'sold_at' => $sale->created_at->copy()->setTimezone(Client::clinicTimezone())->format('H:i'),
            'register_id' => (string) $sale->cash_register_id,
            'client_name' => $sale->client->name,
            'payment_method' => $sale->payment_method->value,
            'subtotal' => Pesos::fromCents($sale->subtotal_cents),
            'discount_percent' => $sale->discount_percent,
            'discount' => Pesos::fromCents($sale->subtotal_cents - $sale->total_cents),
            'total' => Pesos::fromCents($sale->total_cents),
            'lines' => $sale->lines->map(fn (SaleLine $line): array => [
                'name' => $line->name,
                'price' => Pesos::fromCents($line->price_cents),
                'quantity' => $line->quantity,
                'is_product' => $line->inventory_item_id !== null,
            ])->all(),
            'cancellation' => $cancelled === null ? null : [
                'by_name' => $sale->cancelledBy?->name,
                'on' => $cancelled->toDateString(),
                'at' => $cancelled->format('H:i'),
                'reason' => $sale->cancellation_reason,
            ],
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/sales/'.$this->sale->id)];
    }
}
