<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Support\Pesos;

/** Opens the register with the cash there is to start with. */
final class OpenRegisterRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'cash-registers';
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['opening_cash' => ['bail', 'required', ...Pesos::RULES]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'opening_cash' => 'Escribe el fondo inicial. Puede ser 0.',
            'opening_cash.min' => 'De $0 a $1,000,000.',
            'opening_cash.max' => 'De $0 a $1,000,000.',
        ];
    }

    public function openingCents(): int
    {
        return Pesos::toCents($this->float('opening_cash'));
    }
}
