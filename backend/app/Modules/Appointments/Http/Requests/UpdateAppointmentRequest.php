<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Appointment;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Appointments\Services\AppointmentService;
use App\Modules\Specialists\Services\SpecialistService;
use App\Modules\Users\Enums\Role;
use Closure;
use Illuminate\Validation\Rule;

/**
 * Moves an appointment to its next state, or gives it to another specialist («Atiende»).
 */
final class UpdateAppointmentRequest extends DocumentRequest
{
    private ?User $specialist = null;

    /** A specialist moves her appointments through the day, but does not hand them to someone else. */
    public function authorize(): bool
    {
        $user = $this->user();

        // A specialist moves her appointments along, but neither hands them to someone else nor cancels them.
        return ! ($user instanceof User && $user->hasRole(Role::Specialist->value)
            && ($this->has('specialist_id') || $this->input('status') === AppointmentStatus::Cancelled->value));
    }

    protected function resourceType(): string
    {
        return 'appointments';
    }

    protected function resourceId(): string
    {
        $appointment = $this->route('appointment');

        return $appointment instanceof Appointment ? (string) $appointment->id : '';
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'status' => ['bail', 'required_without:specialist_id', 'prohibits:specialist_id', Rule::enum(AppointmentStatus::class)],
            'specialist_id' => ['sometimes', 'string', $this->attendingSpecialist(...)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status' => AppointmentService::STATUS_UNREACHABLE,
            'status.prohibits' => 'Cambia el estado o quién la atiende, no los dos a la vez.',
            'specialist_id' => 'Elige quién la atiende.',
        ];
    }

    public function actor(): User
    {
        /** @var User */
        return $this->user();
    }

    /** Another specialist, when that is the change; otherwise the state it moves to. */
    public function specialist(): ?User
    {
        return $this->specialist;
    }

    public function status(): AppointmentStatus
    {
        return AppointmentStatus::from($this->string('status')->toString());
    }

    /** An active specialist who attends the area of the appointment's service. */
    private function attendingSpecialist(string $attribute, mixed $value, Closure $fail): void
    {
        $appointment = $this->route('appointment');
        $specialist = is_string($value) ? app(SpecialistService::class)->find($value) : null;
        $this->specialist = $specialist !== null && $appointment instanceof Appointment
            && in_array($appointment->service->area, $specialist->specialist->areas ?? [], true) ? $specialist : null;

        if ($this->specialist === null) {
            $fail('Elige quién la atiende.');
        }
    }
}
