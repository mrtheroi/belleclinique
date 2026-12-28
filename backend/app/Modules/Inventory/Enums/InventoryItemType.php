<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Enums;

enum InventoryItemType: string
{
    case Injectable = 'injectable';
    /** Used up in the treatment rooms. */
    case Cabin = 'cabin';
    /** Sold to the patients. */
    case Retail = 'retail';
}
