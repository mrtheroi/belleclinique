<?php

declare(strict_types=1);

namespace App\Modules\Users\Enums;

enum Role: string
{
    case Administrator = 'Administración';
    case Assistant = 'Asistente';
    case Specialist = 'Especialista';
}
