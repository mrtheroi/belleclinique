<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    // Monday 28 December 2026, 10:00 at the clinic.
    $this->travelTo(new DateTimeImmutable('2026-12-28 16:00:00', new DateTimeZone('UTC')));
    $this->service = Service::factory()->create(['area' => 'facial', 'duration_minutes' => 60, 'price_cents' => 95000]);
    $this->paola = specialistAttending('Paola Ríos');
    $this->appointment = Appointment::factory()->create([
        'specialist_id' => $this->paola->id, 'service_id' => $this->service->id, 'date' => '2026-12-29',
        'starts_at' => '11:00:00', 'ends_at' => '12:00:00', 'duration_minutes' => 60, 'price_cents' => 95000, 'status' => 'confirmed',
    ]);
});

function specialistAttending(string $name, array $areas = ['facial'], string $room = 'Cabina 2'): User
{
    $user = userWithRole(Role::Specialist, ['name' => $name]);
    $user->specialist()->create(['areas' => $areas, 'room' => $room]);

    return $user;
}

function rescheduling(Appointment $appointment, string $date, string $time, User $specialist): array
{
    return document('appointments', ['date' => $date, 'time' => $time, 'specialist_id' => (string) $specialist->id], $appointment->id);
}

it('moves an appointment to another day, time and specialist, back to «Por confirmar», keeping its service and price', function (): void {
    $mariana = specialistAttending('Mariana Ortega', room: 'Cabina 3');
    $this->service->update(['duration_minutes' => 90, 'price_cents' => 120000]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '16:00', $mariana))
        ->assertOk()
        ->assertJsonPath('data.attributes.date', '2026-12-30')
        ->assertJsonPath('data.attributes.starts_at', '16:00')
        ->assertJsonPath('data.attributes.ends_at', '17:00')
        ->assertJsonPath('data.attributes.duration_minutes', 60)
        ->assertJsonPath('data.attributes.price', 950)
        ->assertJsonPath('data.attributes.status', 'pending')
        ->assertJsonPath('data.attributes.specialist_name', 'Mariana Ortega')
        ->assertJsonPath('data.attributes.room', 'Cabina 3');

    expect($this->appointment->fresh())
        ->date->format('Y-m-d')->toBe('2026-12-30')
        ->starts_at->toBe('16:00:00')
        ->specialist_id->toBe($mariana->id)
        ->status->value->toBe('pending');
});

it('reschedules only before the patient arrives', function (string $from): void {
    $this->appointment->forceFill(['status' => $from])->save();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '16:00', $this->paola))
        ->assertJsonApiValidationErrors(['date' => 'Esta cita ya no se puede reagendar.']);

    expect($this->appointment->fresh()->date->format('Y-m-d'))->toBe('2026-12-29');
})->with(['waiting', 'in_progress', 'finished', 'no_show', 'cancelled']);

it('follows the rules of booking for the new day, time and specialist', function (string $date, string $time, string $field, string $message): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, $date, $time, $this->paola))
        ->assertJsonApiValidationErrors([$field => $message]);
})->with([
    'a past day' => ['2026-12-27', '11:00', 'date', 'Elige una fecha.'],
    'a Sunday' => ['2027-01-03', '11:00', 'date', 'La clínica no abre los domingos.'],
    'a time today that already passed' => ['2026-12-28', '09:45', 'time', 'Esa hora ya pasó. Elige una más tarde.'],
    'off the quarter' => ['2026-12-30', '11:10', 'time', 'Elige una hora.'],
    'ending after closing' => ['2026-12-30', '17:30', 'time', 'La cita terminaría después del cierre, a las 18:00.'],
]);

it('checks closing time with the duration the appointment keeps, not the one the service has now', function (): void {
    $this->actingAs(userWithRole(Role::Administrator));

    $this->service->update(['duration_minutes' => 30]);
    $this->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '17:30', $this->paola))
        ->assertJsonApiValidationErrors(['time' => 'La cita terminaría después del cierre, a las 18:00.']);

    $this->service->update(['duration_minutes' => 120]);
    $this->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '17:00', $this->paola))
        ->assertOk()
        ->assertJsonPath('data.attributes.ends_at', '18:00');
});

it('gives it only to a specialist who attends the area of its service', function (): void {
    $lucia = specialistAttending('Lucía Medina', ['body']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '11:00', $lucia))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Elige quién la atiende.']);
});

it('does not move it onto another appointment of hers, though it may overlap its own old time', function (): void {
    Appointment::factory()->create([
        'specialist_id' => $this->paola->id, 'date' => '2026-12-29', 'starts_at' => '13:00:00', 'ends_at' => '14:00:00',
        'client_id' => Client::factory()->create(['name' => 'Sofía Ruiz'])->id,
    ]);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-29', '12:30', $this->paola))
        ->assertJsonApiValidationErrors(['time' => 'Paola Ríos ya atiende a Sofía Ruiz a las 13:00. Elige otra hora.']);
    $this->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-29', '11:30', $this->paola))
        ->assertOk()
        ->assertJsonPath('data.attributes.starts_at', '11:30');
});

it('lets only whoever may change appointments reschedule them, and never a specialist', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.update")->assertSuccessful();

    $this->actingAs($this->paola->fresh())
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '11:00', $this->paola))
        ->assertForbidden();
    $this->actingAs(userWithRole(Role::Assistant))
        ->postJson("/api/appointments/{$this->appointment->id}/reschedule", rescheduling($this->appointment, '2026-12-30', '11:00', $this->paola))
        ->assertForbidden();
    expect($this->appointment->fresh()->date->format('Y-m-d'))->toBe('2026-12-29');
});
