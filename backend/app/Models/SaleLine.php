<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A service or a product of a sale, with the name, area and price it was sold with.
 *
 * @property int $id
 * @property int $sale_id
 * @property int|null $service_id
 * @property int|null $inventory_item_id
 * @property string $name
 * @property string|null $area
 * @property int $price_cents
 * @property int $quantity
 */
class SaleLine extends Model
{
    public $timestamps = false;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['price_cents' => 'integer', 'quantity' => 'integer'];
    }
}
