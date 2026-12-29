<?php

declare(strict_types=1);

namespace App\Modules\Sales\Enums;

enum PaymentMethod: string
{
    case Card = 'card';
    case Transfer = 'transfer';
    case Cash = 'cash';
}
