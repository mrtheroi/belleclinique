<?php

declare(strict_types=1);

namespace App\Modules\Sales\Services;

use App\Models\Client;
use App\Modules\Sales\Enums\PaymentMethod;

/** A sale as the person sees it when charging it. */
final readonly class SaleDraft
{
    /**
     * @param  list<array{service_id: int|null, item_id: int|null, quantity: int}>  $lines
     */
    public function __construct(
        public string $key,
        public Client $client,
        public PaymentMethod $paymentMethod,
        public int $discountPercent,
        public int $totalCents,
        public array $lines,
    ) {}
}
