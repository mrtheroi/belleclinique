<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Services;

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Specialists\Services\ClientSpecialistService;
use App\Modules\Users\Enums\Role;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class AppointmentService
{
    public function __construct(private readonly ClientSpecialistService $patients) {}

    /**
     * Books the patient with the specialist; the appointment keeps the service's duration and price of today. A
     * patient nobody has in charge becomes the patient of this specialist.
     */
    public function book(Client $client, Service $service, User $specialist, string $date, string $time, User $actor): Appointment
    {
        return DB::transaction(function () use ($client, $service, $specialist, $date, $time, $actor): Appointment {
            // Lock the specialist, so two bookings at once cannot both find her time free. «No key update» still lets
            // other bookings check her as a foreign key (booked by, moved by), so two of them cannot deadlock.
            User::query()->lockForNoKeyUpdate()->findOrFail($specialist->id);
            $this->ensureFree($specialist, $service, $date, $time);

            // Read who has her now, locked, so two first appointments at once assign her only once.
            $client = Client::query()->lockForUpdate()->findOrFail($client->id);
            if ($client->specialist_id === null) {
                $this->patients->move($client, $actor, $specialist);
            }

            return $this->create($client, $service, $specialist, $date, $time, $actor);
        });
    }

    /**
     * The specialist has nobody else at that time: only appointments the patient did not come to free their time.
     *
     * @throws ValidationException
     */
    private function ensureFree(User $specialist, Service $service, string $date, string $time): void
    {
        // «11:00» on any day: only its time of day matters here.
        $startsAt = CarbonImmutable::parse($time);
        $clash = Appointment::query()
            ->where('specialist_id', $specialist->id)
            ->whereDate('date', $date)
            ->whereNot('status', AppointmentStatus::NoShow)
            ->where('starts_at', '<', $startsAt->addMinutes($service->duration_minutes)->format('H:i:s'))
            ->where('ends_at', '>', $startsAt->format('H:i:s'))
            ->with('client')
            ->orderBy('starts_at')
            ->first();

        if ($clash === null) {
            return;
        }

        $others = User::query()
            ->whereKeyNot($specialist->id)
            ->where('is_active', true)
            ->whereHas('specialist', fn ($query) => $query->whereJsonContains('areas', $service->area))
            ->exists();

        throw ValidationException::withMessages(['time' => sprintf(
            '%s ya atiende a %s a las %s. Elige otra hora%s.',
            $specialist->name,
            $clash->client->name,
            substr($clash->starts_at, 0, 5),
            $others ? ' u otra especialista' : '',
        )]);
    }

    private function create(Client $client, Service $service, User $specialist, string $date, string $time, User $actor): Appointment
    {
        // «11:00» on any day: only its time of day matters here.
        $startsAt = CarbonImmutable::parse($time);

        $appointment = new Appointment;
        $appointment->client_id = $client->id;
        $appointment->service_id = $service->id;
        $appointment->specialist_id = $specialist->id;
        $appointment->setAttribute('date', $date);
        $appointment->starts_at = $startsAt->format('H:i:s');
        $appointment->ends_at = $startsAt->addMinutes($service->duration_minutes)->format('H:i:s');
        $appointment->duration_minutes = $service->duration_minutes;
        $appointment->price_cents = $service->price_cents;
        $appointment->status = AppointmentStatus::Pending;
        $appointment->booked_by_id = $actor->id;
        $appointment->save();

        return $appointment->load(['client', 'service', 'specialist.specialist']);
    }

    /**
     * The appointments of one day, in the order they start; a specialist sees only her own.
     *
     * @return Collection<int, Appointment>
     */
    public function day(string $date, User $viewer): Collection
    {
        return Appointment::query()
            ->whereDate('date', $date)
            ->when($viewer->hasRole(Role::Specialist->value), fn ($query) => $query->where('specialist_id', $viewer->id))
            ->with(['client', 'service', 'specialist.specialist'])
            ->orderBy('starts_at')
            ->orderBy('id')
            ->get();
    }
}
