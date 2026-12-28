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
    case Cancelled = 'cancelled';

    /**
     * Where it can go next: forward one step, «No asistió» while the patient has not arrived, or cancelled until
     * she is attended.
     *
     * @return list<self>
     */
    public function next(): array
    {
        return match ($this) {
            self::Pending => [self::Confirmed, self::NoShow, self::Cancelled],
            self::Confirmed => [self::Waiting, self::NoShow, self::Cancelled],
            self::Waiting => [self::InProgress, self::Cancelled],
            self::InProgress => [self::Finished],
            self::Finished, self::NoShow, self::Cancelled => [],
        };
    }
}
