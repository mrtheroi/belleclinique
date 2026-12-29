<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Support\Pesos;

/** The cash counted, against the one that was expected on screen. */
final class CloseRegisterRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'cash-register-closings';
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        // Wider than the price of one thing: a day adds up.
        $amount = ['required', 'numeric', 'min:0', 'max:10000000000', 'decimal:0,2'];

        return ['counted_cash' => $amount, 'expected_cash' => $amount];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'counted_cash' => 'Escribe el efectivo contado. Puede ser 0.',
            'expected_cash' => 'Falta el efectivo esperado que se veía en pantalla.',
        ];
    }

    public function countedCents(): int
    {
        return Pesos::toCents($this->float('counted_cash'));
    }

    public function expectedCents(): int
    {
        return Pesos::toCents($this->float('expected_cash'));
    }
}
