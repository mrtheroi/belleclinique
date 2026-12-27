<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Enums;

/**
 * Where an appointment is in the day: «Por confirmar», «Confirmada», «En espera», «En curso», «Terminada», «No asistió».
 */
enum AppointmentStatus: string
{
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    case Waiting = 'waiting';
    case InProgress = 'in_progress';
    case Finished = 'finished';
    case NoShow = 'no_show';
}
