<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\InventoryItem;
use App\Models\InventoryLot;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<InventoryLot>
 */
class InventoryLotFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return ['inventory_item_id' => InventoryItem::factory(), 'lot' => fake()->unique()->numerify('L-####'), 'expires_on' => null, 'quantity' => 5];
    }
}
