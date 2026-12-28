<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\InventoryItem;
use App\Modules\Inventory\Enums\InventoryItemType;
use Closure;
use Illuminate\Validation\Rule;

/** An article as the inventory keeps it. Its stock comes from movements, never from here. */
class CreateInventoryItemRequest extends DocumentRequest
{
    use CleansText;

    protected function resourceType(): string
    {
        return 'inventory-items';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        foreach (['name', 'unit'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => $this->clean($this->string($field)->toString())]);
            }
        }
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['bail', 'required', 'string', 'max:255', $this->uniqueName(...)],
            'type' => ['required', Rule::enum(InventoryItemType::class)],
            'unit' => ['required', 'string', 'max:50'],
            'minimum' => ['required', 'integer', 'between:0,100000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            // Not for the whole field: the unique name check says its own message.
            'name.required' => 'Escribe el nombre del artículo.',
            'name.string' => 'Escribe el nombre del artículo.',
            'name.max' => 'Escribe un nombre más corto.',
            'type' => 'Elige un tipo.',
            'unit' => 'Escribe la unidad.',
            'unit.max' => 'Escribe una unidad más corta.',
            'minimum' => 'Escribe un número entero, desde cero.',
            'minimum.between' => $this->integer('minimum') > 0 ? 'Escribe un mínimo menor.' : 'Escribe un número entero, desde cero.',
        ];
    }

    protected function correctedItem(): ?InventoryItem
    {
        return null;
    }

    private function uniqueName(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $taken = InventoryItem::query()
            ->where('search_name', InventoryItem::searchable($value))
            ->when($this->correctedItem(), fn ($query, InventoryItem $item) => $query->whereKeyNot($item->getKey()))
            ->exists();

        if ($taken) {
            $fail('Ya hay un artículo con ese nombre.');
        }
    }
}
