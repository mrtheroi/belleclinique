<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    // Monday 28 December 2026, 10:00 at the clinic.
    $this->travelTo(new DateTimeImmutable('2026-12-28 16:00:00', new DateTimeZone('UTC')));
});

function cancellation(Appointment $appointment): array
{
    return document('appointments', ['status' => 'cancelled'], $appointment->id);
}

it('cancels an appointment until the patient is attended, keeping it on record', function (string $from): void {
    $appointment = Appointment::factory()->create(['status' => $from]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", cancellation($appointment))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'cancelled');

    expect($appointment->fresh()->status->value)->toBe('cancelled');
})->with(['pending', 'confirmed', 'waiting']);

it('does not cancel an appointment already being attended or over', function (string $from): void {
    $appointment = Appointment::factory()->create(['status' => $from]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", cancellation($appointment))
        ->assertJsonApiValidationErrors(['status' => 'Esta cita ya no puede cambiar a ese estado.']);

    expect($appointment->fresh()->status->value)->toBe($from);
})->with(['in_progress', 'finished', 'no_show', 'cancelled']);

it('frees its time for another appointment and takes it off the agenda of the day', function (): void {
    $paola = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $paola->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    $service = Service::factory()->create(['area' => 'facial', 'duration_minutes' => 60]);
    $cancelled = Appointment::factory()->create([
        'specialist_id' => $paola->id, 'service_id' => $service->id, 'date' => '2026-12-29',
        'starts_at' => '11:00:00', 'ends_at' => '12:00:00', 'status' => 'cancelled',
    ]);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->postJson('/api/appointments', document('appointments', [
        'client_id' => (string) Client::factory()->create()->id, 'service_id' => (string) $service->id,
        'specialist_id' => (string) $paola->id, 'date' => '2026-12-29', 'time' => '11:00',
    ]))->assertCreated();
    $this->getJson('/api/appointments?date=2026-12-29')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonMissingPath('data.1')
        ->assertJsonPath('data.0.attributes.status', 'pending');
    expect($cancelled->fresh())->not->toBeNull();
});

it('does not let a specialist cancel, not even her own appointment', function (): void {
    $paola = userWithRole(Role::Specialist);
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.update")->assertSuccessful();
    $appointment = Appointment::factory()->create(['specialist_id' => $paola->id, 'status' => 'pending']);

    $this->actingAs($paola->fresh())
        ->patchJson("/api/appointments/{$appointment->id}", cancellation($appointment))
        ->assertForbidden();
    $this->patchJson("/api/appointments/{$appointment->id}", document('appointments', ['status' => 'confirmed'], $appointment->id))
        ->assertOk();
});

it('gives a specialist no access to the file of a patient whose appointment of today was cancelled', function (): void {
    $paola = userWithRole(Role::Specialist);
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/clients.view")->assertSuccessful();
    $ana = Client::factory()->create(['specialist_id' => userWithRole(Role::Specialist)->id]);
    Appointment::factory()->create(['specialist_id' => $paola->id, 'client_id' => $ana->id, 'date' => '2026-12-28', 'status' => 'cancelled']);

    $this->actingAs($paola->fresh())->getJson("/api/clients/{$ana->id}")->assertNotFound();
});
