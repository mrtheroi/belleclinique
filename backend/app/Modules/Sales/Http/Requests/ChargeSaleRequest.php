<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Models\User;
use App\Modules\Sales\Enums\PaymentMethod;
use App\Modules\Sales\Services\SaleDraft;
use App\Support\Pesos;
use Closure;
use Illuminate\Validation\Rule;
use LogicException;

/** Charges services and products to a patient, for the total that was on screen. */
final class ChargeSaleRequest extends DocumentRequest
{
    private const array DISCOUNTS = [0, 5, 10, 15];

    private ?Client $client = null;

    protected function resourceType(): string
    {
        return 'sales';
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'key' => ['required', 'uuid'],
            'client_id' => ['bail', 'required', $this->knownClient(...)],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'discount_percent' => ['required', 'integer', Rule::in(self::DISCOUNTS)],
            'total' => ['required', 'numeric', 'min:0', 'max:10000000000', 'decimal:0,2'],
            'lines' => ['bail', 'required', 'array', 'list', 'max:50'],
            'lines.*' => [$this->oneThing(...)],
            'lines.*.quantity' => ['required', 'integer:strict', 'between:1,999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'key' => 'Falta la clave de la venta.',
            'client_id' => 'Elige un paciente.',
            'payment_method' => 'Elige una forma de pago.',
            'discount_percent' => 'Elige un descuento.',
            'total' => 'Falta el total que se veía en pantalla.',
            'lines' => 'Agrega un servicio o producto para cobrar.',
            'lines.max' => 'Una venta lleva hasta 50 renglones.',
            'lines.*.quantity' => 'De 1 a 999.',
        ];
    }

    public function sale(): SaleDraft
    {
        $lines = [];
        foreach ($this->array('lines') as $line) {
            if (is_array($line)) {
                $lines[] = [
                    'service_id' => $this->id($line['service_id'] ?? null),
                    'item_id' => $this->id($line['item_id'] ?? null),
                    'quantity' => is_numeric($line['quantity']) ? (int) $line['quantity'] : 0,
                ];
            }
        }

        return new SaleDraft(
            strtolower($this->string('key')->toString()),
            $this->client ?? throw new LogicException('The request was not validated.'),
            PaymentMethod::from($this->string('payment_method')->toString()),
            $this->integer('discount_percent'),
            Pesos::toCents($this->float('total')),
            $lines,
        );
    }

    private function knownClient(string $attribute, mixed $value, Closure $fail): void
    {
        $user = $this->user();
        $id = $this->id($value);
        $this->client = $id !== null && $user instanceof User ? Client::query()->visibleTo($user)->find($id) : null;

        if ($this->client === null) {
            $fail('Elige un paciente.');
        }
    }

    private function oneThing(string $attribute, mixed $line, Closure $fail): void
    {
        $named = is_array($line) ? array_filter([$line['service_id'] ?? null, $line['item_id'] ?? null], fn (mixed $id): bool => $id !== null) : [];

        if (count($named) !== 1 || $this->id(reset($named)) === null) {
            $fail('Elige un servicio o producto.');
        }
    }

    private function id(mixed $value): ?int
    {
        return is_string($value) && preg_match('/^[0-9]{1,18}$/D', $value) === 1 ? (int) $value : null;
    }
}
