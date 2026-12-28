<?php

declare(strict_types=1);

namespace App\Modules\Clients\Enums;

enum PhotoAngle: string
{
    case Front = 'front';
    case Left = 'left';
    case Right = 'right';
}
