<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Enums;

/** The areas of the clinic a specialist attends, as the design colours them. */
enum Area: string
{
    case Facial = 'facial';
    case Injectable = 'injectable';
    case Body = 'body';
}
