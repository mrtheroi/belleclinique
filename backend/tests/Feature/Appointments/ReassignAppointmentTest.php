<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Users\Enums\Role;

function attending(string $name, array $areas = ['facial']): User
{
    $user = userWithRole(Role::Specialist, ['name' => $name]);
    $user->specialist()->create(['areas' => $areas, 'room' => 'Cabina 2']);

    return $user;
}

function reassignment(Appointment $appointment, User $specialist): array
{
    return document('appointments', ['specialist_id' => (string) $specialist->id], $appointment->id);
}

beforeEach(function (): void {
    $this->paola = attending('Paola Ríos');
    $this->lucia = attending('Lucía Medina', ['facial', 'body']);
    $this->ana = Client::factory()->create(['name' => 'Ana López', 'specialist_id' => $this->paola->id]);
    $this->appointment = Appointment::factory()->create([
        'client_id' => $this->ana->id,
        'service_id' => Service::factory()->create(['area' => 'facial'])->id,
        'specialist_id' => $this->paola->id,
        'starts_at' => '11:00:00',
        'ends_at' => '11:45:00',
    ]);
});

it('gives the appointment to another specialist, and keeps who is in charge', function (string $status): void {
    $this->appointment->forceFill(['status' => $status])->save();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$this->appointment->id}", reassignment($this->appointment, $this->lucia))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist_name', 'Lucía Medina')
        ->assertJsonPath('data.attributes.status', $status);

    expect($this->ana->fresh()->specialist_id)->toBe($this->paola->id);
})->with(['pending', 'confirmed', 'waiting']);

it('keeps the specialist once the patient is being attended or the appointment closed', function (string $status): void {
    $this->appointment->forceFill(['status' => $status])->save();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$this->appointment->id}", reassignment($this->appointment, $this->lucia))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Esta cita ya no puede cambiar de especialista.']);

    expect($this->appointment->fresh()->specialist_id)->toBe($this->paola->id);
})->with(['in_progress', 'finished', 'no_show']);

it('does not give it to a specialist busy at that time, as in the design', function (): void {
    Appointment::factory()->create([
        'client_id' => Client::factory()->create(['name' => 'Sofía Ruiz'])->id,
        'specialist_id' => $this->lucia->id,
        'starts_at' => '11:30:00',
        'ends_at' => '12:00:00',
    ]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$this->appointment->id}", reassignment($this->appointment, $this->lucia))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Lucía Medina ya atiende a Sofía Ruiz a las 11:30.']);

    expect($this->appointment->fresh()->specialist_id)->toBe($this->paola->id);
});

it('gives it only to an active specialist of its area', function (Closure $someone): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$this->appointment->id}", reassignment($this->appointment, $someone()))
        ->assertJsonApiValidationErrors(['specialist_id' => 'Elige quién la atiende.']);
})->with([
    'another area' => [fn (): User => attending('Mariana Ortega', ['injectable'])],
    'without access' => [fn (): User => tap(attending('Mariana Ortega'), fn (User $user) => $user->update(['is_active' => false]))],
    'not a specialist' => [fn (): User => userWithRole(Role::Assistant)],
]);

it('does not let a specialist give her appointment to someone else', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.update")->assertSuccessful();

    $this->actingAs($this->paola->fresh())
        ->patchJson("/api/appointments/{$this->appointment->id}", reassignment($this->appointment, $this->lucia))
        ->assertForbidden();

    expect($this->appointment->fresh()->specialist_id)->toBe($this->paola->id);
});

it('changes either the state or the specialist, not both at once', function (): void {
    $both = reassignment($this->appointment, $this->lucia);
    $both['data']['attributes']['status'] = 'confirmed';

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$this->appointment->id}", $both)
        ->assertJsonApiValidationErrors(['status' => 'Cambia el estado o quién la atiende, no los dos a la vez.']);

    expect($this->appointment->fresh()->only('specialist_id', 'status'))
        ->toBe(['specialist_id' => $this->paola->id, 'status' => AppointmentStatus::Pending]);
});
