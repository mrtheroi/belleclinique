<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Services;

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Specialists\Services\ClientSpecialistService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class AppointmentService
{
    public const string STATUS_UNREACHABLE = 'Esta cita ya no puede cambiar a ese estado.';

    public const string SPECIALIST_FIXED = 'Esta cita ya no puede cambiar de especialista.';

    public const string NOT_RESCHEDULABLE = 'Esta cita ya no se puede reagendar.';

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
    /**
     * Her time must be free for that long; an appointment being moved does not stand in its own way.
     */
    private function ensureFree(User $specialist, Service $service, string $date, string $time, ?int $minutes = null, ?Appointment $moving = null): void
    {
        // «11:00» on any day: only its time of day matters here.
        $startsAt = CarbonImmutable::parse($time);
        $endsAt = $startsAt->addMinutes($minutes ?? $service->duration_minutes);
        $clash = $this->clash($specialist, $date, $startsAt->format('H:i:s'), $endsAt->format('H:i:s'), $moving);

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

    /** The first appointment of the specialist that day overlapping that time, besides the one being moved. */
    private function clash(User $specialist, string $date, string $startsAt, string $endsAt, ?Appointment $moving = null): ?Appointment
    {
        return Appointment::query()
            ->where('specialist_id', $specialist->id)
            ->whereDate('date', $date)
            ->whereNotIn('status', [AppointmentStatus::NoShow, AppointmentStatus::Cancelled])
            ->where('starts_at', '<', $endsAt)
            ->where('ends_at', '>', $startsAt)
            ->when($moving, fn ($query, Appointment $appointment) => $query->whereKeyNot($appointment->id))
            ->with('client')
            ->orderBy('starts_at')
            ->first();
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
     * The appointments of one day, in the order they start, without the cancelled ones; a specialist sees only her own.
     *
     * @return Collection<int, Appointment>
     */
    public function day(string $date, User $viewer): Collection
    {
        $appointments = Appointment::query()
            ->whereDate('date', $date)
            ->whereNot('status', AppointmentStatus::Cancelled)
            ->visibleTo($viewer)
            ->with(['client', 'service', 'specialist.specialist'])
            ->orderBy('starts_at')
            ->orderBy('id')
            ->get();

        return $this->withClientAccess($appointments, $viewer);
    }

    /**
     * Marks whether the viewer may open each patient's file, with the very rule that guards the file
     * (Client::visibleTo), in one query for the whole list.
     *
     * @param  Collection<int, Appointment>  $appointments
     * @return Collection<int, Appointment>
     */
    public function withClientAccess(Collection $appointments, User $viewer): Collection
    {
        $visible = $viewer->can('clients.view')
            ? Client::query()->visibleTo($viewer)->whereIn('id', $appointments->pluck('client_id')->unique())->pluck('id')->all()
            : [];

        return $appointments->each(function (Appointment $appointment) use ($visible): void {
            $appointment->viewerMayOpenClient = in_array($appointment->client_id, $visible, true);
        });
    }

    /**
     * Moves the appointment one step on, checked against its state of now, locked, so two people pressing the
     * same button at once move it only once. It is read again among those the actor may see, so a specialist cannot
     * move one handed to someone else while her request was on its way.
     *
     * @throws ValidationException
     */
    public function changeStatus(Appointment $appointment, AppointmentStatus $status, User $actor): Appointment
    {
        return DB::transaction(function () use ($appointment, $status, $actor): Appointment {
            $appointment = Appointment::query()->visibleTo($actor)->lockForNoKeyUpdate()->findOrFail($appointment->id);
            if (! in_array($status, $appointment->status->next(), true)) {
                throw ValidationException::withMessages(['status' => self::STATUS_UNREACHABLE]);
            }

            $appointment->status = $status;
            $appointment->save();

            return $appointment->load(['client', 'service', 'specialist.specialist']);
        });
    }

    /**
     * Gives the appointment to another specialist, free at its time, while the patient has not started. Who is in
     * charge of the patient stays the same.
     *
     * @throws ValidationException
     */
    /**
     * Moves it to another day, time and specialist, back to «Por confirmar»; it keeps its service, duration and
     * price, and who is in charge of the patient does not change.
     */
    public function reschedule(Appointment $appointment, User $specialist, string $date, string $time): Appointment
    {
        return DB::transaction(function () use ($appointment, $specialist, $date, $time): Appointment {
            User::query()->lockForNoKeyUpdate()->findOrFail($specialist->id);
            $appointment = Appointment::query()->lockForNoKeyUpdate()->findOrFail($appointment->id);
            if (! in_array($appointment->status, [AppointmentStatus::Pending, AppointmentStatus::Confirmed], true)) {
                throw ValidationException::withMessages(['date' => self::NOT_RESCHEDULABLE]);
            }

            $this->ensureFree($specialist, $appointment->service, $date, $time, $appointment->duration_minutes, $appointment);

            // «16:00» on any day: only its time of day matters here.
            $startsAt = CarbonImmutable::parse($time);
            $appointment->specialist_id = $specialist->id;
            $appointment->setAttribute('date', $date);
            $appointment->starts_at = $startsAt->format('H:i:s');
            $appointment->ends_at = $startsAt->addMinutes($appointment->duration_minutes)->format('H:i:s');
            $appointment->status = AppointmentStatus::Pending;
            $appointment->save();

            return $appointment->load(['client', 'service', 'specialist.specialist']);
        });
    }

    public function reassign(Appointment $appointment, User $specialist): Appointment
    {
        return DB::transaction(function () use ($appointment, $specialist): Appointment {
            User::query()->lockForNoKeyUpdate()->findOrFail($specialist->id);
            $appointment = Appointment::query()->lockForNoKeyUpdate()->findOrFail($appointment->id);
            if (! in_array($appointment->status, [AppointmentStatus::Pending, AppointmentStatus::Confirmed, AppointmentStatus::Waiting], true)) {
                throw ValidationException::withMessages(['specialist_id' => self::SPECIALIST_FIXED]);
            }

            $clash = $this->clash($specialist, $appointment->date->format('Y-m-d'), $appointment->starts_at, $appointment->ends_at, $appointment);
            if ($clash !== null) {
                throw ValidationException::withMessages(['specialist_id' => sprintf(
                    '%s ya atiende a %s a las %s.', $specialist->name, $clash->client->name, substr($clash->starts_at, 0, 5),
                )]);
            }

            $appointment->specialist_id = $specialist->id;
            $appointment->save();

            return $appointment->load(['client', 'service', 'specialist.specialist']);
        });
    }
}
