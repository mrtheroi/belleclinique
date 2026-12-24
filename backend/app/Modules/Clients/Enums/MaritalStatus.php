<?php

declare(strict_types=1);

namespace App\Modules\Clients\Enums;

enum MaritalStatus: string
{
    case Single = 'single';
    case Married = 'married';
    case Other = 'other';
}
