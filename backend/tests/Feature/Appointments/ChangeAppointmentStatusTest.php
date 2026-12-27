<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Appointments\Services\AppointmentService;
use App\Modules\Users\Enums\Role;
use Illuminate\Database\Eloquent\ModelNotFoundException;

function statusChange(Appointment $appointment, string $status): array
{
    return document('appointments', ['status' => $status], $appointment->id);
}

it('moves an appointment through the day, one step at a time, as in the design', function (): void {
    $appointment = Appointment::factory()->create(['status' => 'pending']);
    $this->actingAs(userWithRole(Role::Administrator));

    foreach (['confirmed', 'waiting', 'in_progress', 'finished'] as $status) {
        $this->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, $status))
            ->assertOk()
            ->assertJsonPath('data.attributes.status', $status);
    }

    expect($appointment->fresh()->status->value)->toBe('finished');
});

it('marks that the patient did not come while she has not arrived', function (string $from): void {
    $appointment = Appointment::factory()->create(['status' => $from]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, 'no_show'))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'no_show');
})->with(['pending', 'confirmed']);

it('does not skip a step, go back, or change a closed appointment', function (string $from, string $to): void {
    $appointment = Appointment::factory()->create(['status' => $from]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, $to))
        ->assertJsonApiValidationErrors(['status' => 'Esta cita ya no puede cambiar a ese estado.']);

    expect($appointment->fresh()->status->value)->toBe($from);
})->with([
    'skipping confirmation' => ['pending', 'waiting'],
    'going back' => ['confirmed', 'pending'],
    'no-show once she arrived' => ['waiting', 'no_show'],
    'after finishing' => ['finished', 'in_progress'],
    'after a no-show' => ['no_show', 'confirmed'],
    'staying where it is' => ['confirmed', 'confirmed'],
]);

it('says when the state is not one of the agenda', function (): void {
    $appointment = Appointment::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, 'lost'))
        ->assertJsonApiValidationErrors(['status' => 'Esta cita ya no puede cambiar a ese estado.']);
});

it('lets a specialist move only her own appointments', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.update")->assertSuccessful();
    $paola = userWithRole(Role::Specialist);
    $hers = Appointment::factory()->create(['specialist_id' => $paola->id]);
    $another = Appointment::factory()->create();

    $this->actingAs($paola->fresh())->patchJson("/api/appointments/{$another->id}", statusChange($another, 'confirmed'))->assertNotFound();
    $this->actingAs($paola->fresh())->patchJson("/api/appointments/{$hers->id}", statusChange($hers, 'confirmed'))->assertOk();

    expect($another->fresh()->status->value)->toBe('pending');
});

it('lets an assistant move appointments only when her role can update them', function (): void {
    $appointment = Appointment::factory()->create();
    $assistant = userWithRole(Role::Assistant);
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.view")->assertSuccessful();

    $this->actingAs($assistant->fresh())->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, 'confirmed'))->assertForbidden();

    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.update")->assertSuccessful();
    $this->actingAs($assistant->fresh())->patchJson("/api/appointments/{$appointment->id}", statusChange($appointment, 'confirmed'))->assertOk();
});

it('does not let a specialist move an appointment given to someone else while she was moving it', function (): void {
    $paola = userWithRole(Role::Specialist);
    $read = Appointment::factory()->create(['specialist_id' => $paola->id]);
    // What her request found before an administrator handed the appointment over.
    Appointment::query()->whereKey($read->id)->update(['specialist_id' => userWithRole(Role::Specialist)->id]);

    expect(fn () => app(AppointmentService::class)
        ->changeStatus($read, AppointmentStatus::Confirmed, $paola))
        ->toThrow(ModelNotFoundException::class);

    expect($read->fresh()->status->value)->toBe('pending');
});
