<?php

declare(strict_types=1);

namespace App\Modules\Sales\Enums;

enum PaymentMethod: string
{
    case Card = 'card';
    case Cash = 'cash';
    case Transfer = 'transfer';
}
