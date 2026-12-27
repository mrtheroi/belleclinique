<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Specialists\Services\SpecialistService;
use Carbon\CarbonImmutable;
use Closure;

/**
 * Books a patient with a specialist for one service, on a day and at a time of the clinic's clock.
 */
final class BookAppointmentRequest extends DocumentRequest
{
    /** The clinic opens at 9:00 and closes at 18:00, and the agenda runs in quarters of an hour. */
    private const string OPENS_AT = '09:00';

    private const string CLOSES_AT = '18:00';

    private const int SLOT_MINUTES = 15;

    private ?Client $client = null;

    private ?Service $service = null;

    private ?User $specialist = null;

    protected function resourceType(): string
    {
        return 'appointments';
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'client_id' => ['required', 'string', $this->knownClient(...)],
            'service_id' => ['required', 'string', $this->offeredService(...)],
            'specialist_id' => ['required', 'string', $this->attendingSpecialist(...)],
            'date' => ['bail', 'required', 'date_format:Y-m-d', 'after_or_equal:'.$this->today(), $this->openDay(...)],
            'time' => ['bail', 'required', 'date_format:H:i', $this->openSlot(...), $this->endsByClosing(...)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'client_id' => 'Elige un paciente.',
            'service_id' => 'Elige un servicio.',
            'specialist_id' => 'Elige quién la atiende.',
            // Not for the whole field: the open day and closing checks say their own message.
            'date.required' => 'Elige una fecha.',
            'date.date_format' => 'Elige una fecha.',
            'date.after_or_equal' => 'Elige una fecha.',
            'time.required' => 'Elige una hora.',
            'time.date_format' => 'Elige una hora.',
        ];
    }

    private function today(): string
    {
        return CarbonImmutable::now(config()->string('clinic.timezone'))->toDateString();
    }

    private function openDay(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && CarbonImmutable::createFromFormat('!Y-m-d', $value)?->isSunday() === true) {
            $fail('La clínica no abre los domingos.');
        }
    }

    /** A quarter of an hour the clinic is open: from 9:00 to 17:45. */
    private function openSlot(string $attribute, mixed $value, Closure $fail): void
    {
        $minutes = is_string($value) ? self::minutes($value) : null;
        if ($minutes === null || $minutes < self::minutes(self::OPENS_AT) || $minutes >= self::minutes(self::CLOSES_AT) || $minutes % self::SLOT_MINUTES !== 0) {
            $fail('Elige una hora.');
        }
    }

    private function endsByClosing(string $attribute, mixed $value, Closure $fail): void
    {
        $minutes = is_string($value) ? self::minutes($value) : null;
        if ($minutes !== null && $this->service !== null && $minutes + $this->service->duration_minutes > self::minutes(self::CLOSES_AT)) {
            $fail('La cita terminaría después del cierre, a las 18:00.');
        }
    }

    /** «11:30» is 690 minutes after midnight. */
    private static function minutes(string $time): ?int
    {
        return preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $time, $parts) === 1 ? (int) $parts[1] * 60 + (int) $parts[2] : null;
    }

    public function client(): Client
    {
        return $this->client ?? throw new \LogicException('The request was not validated.');
    }

    public function service(): Service
    {
        return $this->service ?? throw new \LogicException('The request was not validated.');
    }

    public function specialist(): User
    {
        return $this->specialist ?? throw new \LogicException('The request was not validated.');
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

    private function knownClient(string $attribute, mixed $value, Closure $fail): void
    {
        $user = $this->user();
        $this->client = is_string($value) && ctype_digit($value) && $user instanceof User
            ? Client::query()->visibleTo($user)->find((int) $value)
            : null;
        // A patient she only attends today is not hers to book: a first appointment would put her in charge.
        if ($this->client !== null && $user instanceof User && ! $this->client->isManagedBy($user)) {
            $this->client = null;
        }

        if ($this->client === null) {
            $fail('Elige un paciente.');
        }
    }

    private function offeredService(string $attribute, mixed $value, Closure $fail): void
    {
        $this->service = is_string($value) && ctype_digit($value)
            ? Service::query()->where('is_active', true)->find((int) $value)
            : null;

        if ($this->service === null) {
            $fail('Elige un servicio.');
        }
    }

    /** An active specialist; when the service is known, one who attends its area. */
    private function attendingSpecialist(string $attribute, mixed $value, Closure $fail): void
    {
        $specialist = is_string($value) ? app(SpecialistService::class)->find($value) : null;
        $attendsArea = $specialist !== null
            && ($this->service === null || in_array($this->service->area, $specialist->specialist->areas ?? [], true));
        $this->specialist = $attendsArea ? $specialist : null;

        if ($this->specialist === null) {
            $fail('Elige quién la atiende.');
        }
    }
}
