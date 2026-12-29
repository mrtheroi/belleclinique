<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Enums;

enum MovementReason: string
{
    case Purchase = 'purchase';
    case Recount = 'recount';
    case CabinUse = 'cabin_use';
    case Waste = 'waste';
    case Expired = 'expired';
    /** Only by charging or cancelling a sale, never by hand. */
    case Sale = 'sale';
    case SaleCancelled = 'sale_cancelled';

    /**
     * Those a person can choose.
     *
     * @return list<self>
     */
    public static function of(MovementDirection $direction): array
    {
        return match ($direction) {
            MovementDirection::In => [self::Purchase, self::Recount],
            MovementDirection::Out => [self::CabinUse, self::Waste, self::Expired],
        };
    }
}
