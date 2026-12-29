<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Enums\MovementReason;
use App\Support\CleansText;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Something that comes in, with its lot when it has one, or goes out of one of the lots there are. */
final class RegisterMovementRequest extends DocumentRequest
{
    use CleansText;

    protected function resourceType(): string
    {
        return 'inventory-movements';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        if (is_string($this->input('lot'))) {
            // One lot, however it is typed.
            $lot = Str::upper($this->clean($this->string('lot')->toString()));
            $this->merge(['lot' => $lot === '' ? null : $lot]);
        }
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        $direction = is_string($this->input('direction')) ? MovementDirection::tryFrom($this->input('direction')) : null;

        return [
            'direction' => ['required', Rule::enum(MovementDirection::class)],
            'quantity' => ['required', 'integer', 'between:1,100000'],
            'reason' => ['required', Rule::in($direction === null ? MovementReason::cases() : MovementReason::of($direction))],
            // The one that was on screen, so a movement registered meanwhile is noticed.
            'revision' => ['required', 'integer', 'min:0'],
            ...($direction === MovementDirection::Out ? [
                'lot_id' => ['required', 'string', 'max:18', 'regex:/^[0-9]+$/'],
            ] : [
                'lot' => ['nullable', 'required_with:expires_on', 'string', 'max:50'],
                'expires_on' => ['bail', 'nullable', 'date_format:Y-m-d', ...($this->input('reason') === MovementReason::Purchase->value
                    ? ['after_or_equal:'.Client::clinicToday()->toDateString()]
                    : [])],
            ]),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'direction' => 'Elige entrada o salida.',
            'quantity' => 'Escribe una cantidad entera mayor que cero.',
            'quantity.between' => $this->integer('quantity') > 0
                ? 'Escribe una cantidad menor.'
                : 'Escribe una cantidad entera mayor que cero.',
            'reason' => 'Elige un motivo.',
            'revision' => 'Falta la revisión del artículo que se veía en pantalla.',
            'lot_id' => 'Elige un lote.',
            'lot.required_with' => 'Escribe el lote que caduca ese día.',
            'lot' => 'Escribe un lote más corto.',
            'expires_on.after_or_equal' => 'Esa caducidad ya pasó.',
            'expires_on' => 'Escribe una fecha válida.',
        ];
    }

    public function direction(): MovementDirection
    {
        return MovementDirection::from($this->string('direction')->toString());
    }

    public function reason(): MovementReason
    {
        return MovementReason::from($this->string('reason')->toString());
    }

    public function lot(): ?string
    {
        return $this->filled('lot') ? $this->string('lot')->toString() : null;
    }

    public function expiresOn(): ?string
    {
        return $this->filled('expires_on') ? $this->string('expires_on')->toString() : null;
    }
}
