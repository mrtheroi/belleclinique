<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Appointment;
use App\Models\User;
use App\Modules\Specialists\Services\SpecialistService;
use App\Modules\Users\Enums\Role;
use Closure;

/**
 * Moves an appointment to another day, time and specialist, with the rules of booking; it keeps its service,
 * duration and price.
 */
final class RescheduleAppointmentRequest extends DocumentRequest
{
    use SchedulesInClinicHours;

    private ?User $specialist = null;

    /** A specialist does not move her appointments: the assistant does. */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user instanceof User && ! $user->hasRole(Role::Specialist->value);
    }

    protected function resourceType(): string
    {
        return 'appointments';
    }

    /** A moved appointment keeps the duration it was booked with, even if the service changed since. */
    protected function scheduledMinutes(): int
    {
        return $this->appointment()->duration_minutes;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'specialist_id' => ['required', 'string', $this->attendingSpecialist(...)],
            'date' => ['bail', 'required', 'date_format:Y-m-d', 'after_or_equal:'.$this->today(), $this->openDay(...)],
            'time' => ['bail', 'required', 'date_format:H:i', $this->openSlot(...), $this->notPast(...), $this->endsByClosing(...)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'specialist_id' => 'Elige quién la atiende.',
            'date.required' => 'Elige una fecha.',
            'date.date_format' => 'Elige una fecha.',
            'date.after_or_equal' => 'Elige una fecha.',
            'time.required' => 'Elige una hora.',
            'time.date_format' => 'Elige una hora.',
        ];
    }

    public function appointment(): Appointment
    {
        /** @var Appointment */
        return $this->route('appointment');
    }

    public function specialist(): User
    {
        /** @var User */
        return $this->specialist;
    }

    public function actor(): User
    {
        /** @var User */
        return $this->user();
    }

    public function day(): string
    {
        return $this->string('date')->toString();
    }

    public function startTime(): string
    {
        return $this->string('time')->toString();
    }

    private function attendingSpecialist(string $attribute, mixed $value, Closure $fail): void
    {
        $specialist = is_string($value) ? app(SpecialistService::class)->find($value) : null;
        $this->specialist = $specialist !== null
            && in_array($this->appointment()->service->area, $specialist->specialist->areas ?? [], true) ? $specialist : null;

        if ($this->specialist === null) {
            $fail('Elige quién la atiende.');
        }
    }
}
