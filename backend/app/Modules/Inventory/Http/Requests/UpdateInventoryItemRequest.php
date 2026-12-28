<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Requests;

use App\Models\InventoryItem;

/** Corrects an article: the same fields, rules and messages as adding one, each one optional. */
final class UpdateInventoryItemRequest extends CreateInventoryItemRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    #[\Override]
    public function rules(): array
    {
        return array_map(fn (array $rules): array => ['sometimes', ...$rules], parent::rules());
    }

    protected function resourceId(): string
    {
        return (string) $this->correctedItem()?->id;
    }

    protected function correctedItem(): ?InventoryItem
    {
        $item = $this->route('item');

        return $item instanceof InventoryItem ? $item : null;
    }
}
