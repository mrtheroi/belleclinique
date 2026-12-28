<?php

declare(strict_types=1);

namespace App\Modules\Clients\Enums;

enum PhotoMoment: string
{
    case Before = 'before';
    case After = 'after';
}
