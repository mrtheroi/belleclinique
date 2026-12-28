<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Enums\MovementReason;
use Illuminate\Database\Eloquent\Model;

/**
 * Something that came into a lot or went out of it, never changed afterwards.
 *
 * @property int $id
 * @property int $inventory_lot_id
 * @property MovementDirection $direction
 * @property int $quantity
 * @property MovementReason $reason
 * @property int $registered_by_id
 */
class InventoryMovement extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['direction' => MovementDirection::class, 'quantity' => 'integer', 'reason' => MovementReason::class];
    }
}
