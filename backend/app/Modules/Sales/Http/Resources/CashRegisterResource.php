<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\CashRegister;
use App\Models\Client;
use App\Support\Pesos;
use Illuminate\Http\Request;

final class CashRegisterResource extends Resource
{
    public function __construct(private readonly CashRegister $register)
    {
        parent::__construct($register);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'cash-registers';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $opened = $this->register->created_at->copy()->setTimezone(Client::clinicTimezone());

        return [
            'opening_cash' => Pesos::fromCents($this->register->opening_cents),
            // On the clinic's clock. The day matters when it was left open the day before.
            'opened_on' => $opened->toDateString(),
            'opened_at' => $opened->format('H:i'),
            'opened_by_name' => $this->register->openedBy->name,
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/cash-registers/'.$this->register->id)];
    }
}
