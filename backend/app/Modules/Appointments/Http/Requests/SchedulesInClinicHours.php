<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Requests;

use Carbon\CarbonImmutable;
use Closure;

/**
 * The day and time rules of the agenda, shared by booking and rescheduling: an open day from today on, a quarter of
 * an hour the clinic is open, and an appointment that ends by closing time.
 */
trait SchedulesInClinicHours
{
    /** The clinic opens at 9:00 and closes at 18:00, and the agenda runs in quarters of an hour. */
    private const string OPENS_AT = '09:00';

    private const string CLOSES_AT = '18:00';

    private const int SLOT_MINUTES = 15;

    protected function today(): string
    {
        return CarbonImmutable::now(config()->string('clinic.timezone'))->toDateString();
    }

    protected function openDay(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && CarbonImmutable::createFromFormat('!Y-m-d', $value)?->isSunday() === true) {
            $fail('La clínica no abre los domingos.');
        }
    }

    /** A quarter of an hour the clinic is open: from 9:00 to 17:45. */
    protected function openSlot(string $attribute, mixed $value, Closure $fail): void
    {
        $minutes = is_string($value) ? self::minutes($value) : null;
        if ($minutes === null || $minutes < self::minutes(self::OPENS_AT) || $minutes >= self::minutes(self::CLOSES_AT) || $minutes % self::SLOT_MINUTES !== 0) {
            $fail('Elige una hora.');
        }
    }

    protected function endsByClosing(string $attribute, mixed $value, Closure $fail): void
    {
        $minutes = is_string($value) ? self::minutes($value) : null;
        if ($minutes !== null && $this->scheduledMinutes() !== null && $minutes + $this->scheduledMinutes() > self::minutes(self::CLOSES_AT)) {
            $fail('La cita terminaría después del cierre, a las 18:00.');
        }
    }

    /** Today, the time must not have passed yet at the clinic. */
    protected function notPast(string $attribute, mixed $value, Closure $fail): void
    {
        $now = CarbonImmutable::now(config()->string('clinic.timezone'));
        $minutes = is_string($value) ? self::minutes($value) : null;
        if ($minutes !== null && $this->input('date') === $now->toDateString() && $minutes < $now->hour * 60 + $now->minute) {
            $fail('Esa hora ya pasó. Elige una más tarde.');
        }
    }

    /** «11:30» is 690 minutes after midnight. */
    protected static function minutes(string $time): ?int
    {
        return preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $time, $parts) === 1 ? (int) $parts[1] * 60 + (int) $parts[2] : null;
    }

    /** How long the appointment lasts, which must fit before closing; null while it is unknown. */
    abstract protected function scheduledMinutes(): ?int;
}
