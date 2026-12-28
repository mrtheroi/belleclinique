<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    // Tuesday 29 December 2026, 10:00 at the clinic.
    $this->travelTo(new DateTimeImmutable('2026-12-29 16:00:00', new DateTimeZone('UTC')));

    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $admin = userWithRole(Role::Administrator);
    foreach (['clients.view', 'records.view'] as $permission) {
        $this->actingAs($admin)->putJson("/api/roles/{$role->id}/permissions/{$permission}")->assertSuccessful();
    }

    $this->paola = userWithRole(Role::Specialist);
    $this->ana = Client::factory()->create(['specialist_id' => userWithRole(Role::Specialist)->id]);
});

function appointmentWith(User $specialist, Client $client, array $attributes = []): Appointment
{
    return Appointment::factory()->create(['specialist_id' => $specialist->id, 'client_id' => $client->id, 'date' => '2026-12-29', ...$attributes]);
}

it('lets a specialist see the whole file of a patient she attends today, though not in her charge', function (string $status): void {
    appointmentWith($this->paola, $this->ana, ['status' => $status]);
    $this->actingAs($this->paola->fresh());

    $this->getJson("/api/clients/{$this->ana->id}")->assertOk();
    $this->getJson("/api/clients/{$this->ana->id}/clinical-history")->assertOk();
    $this->getJson("/api/clients/{$this->ana->id}/notes")->assertOk();
    $this->getJson('/api/clients')->assertOk()->assertJsonPath('data.*.id', [(string) $this->ana->id]);
})->with(['pending', 'confirmed', 'waiting', 'in_progress']);

it('closes the file again once the appointment of today is over, or when it is not today or not hers', function (Closure $appointment): void {
    $appointment($this);
    $this->actingAs($this->paola->fresh());

    $this->getJson("/api/clients/{$this->ana->id}")->assertNotFound();
    $this->getJson("/api/clients/{$this->ana->id}/clinical-history")->assertNotFound();
    $this->getJson('/api/clients')->assertOk()->assertJsonCount(0, 'data');
})->with([
    'finished' => [fn ($test) => appointmentWith($test->paola, $test->ana, ['status' => 'finished'])],
    'no-show' => [fn ($test) => appointmentWith($test->paola, $test->ana, ['status' => 'no_show'])],
    'yesterday' => [fn ($test) => appointmentWith($test->paola, $test->ana, ['date' => '2026-12-28'])],
    'tomorrow' => [fn ($test) => appointmentWith($test->paola, $test->ana, ['date' => '2026-12-30'])],
    'with another specialist' => [fn ($test) => appointmentWith(userWithRole(Role::Specialist), $test->ana)],
]);

it('counts today on the clinic clock', function (): void {
    // 23:30 on Tuesday at the clinic is already Wednesday in UTC.
    $this->travelTo(new DateTimeImmutable('2026-12-30 05:30:00', new DateTimeZone('UTC')));
    appointmentWith($this->paola, $this->ana);

    $this->actingAs($this->paola->fresh())->getJson("/api/clients/{$this->ana->id}")->assertOk();
});

it('lets the specialist of today write the evolution note and the clinical history', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/records.create")->assertSuccessful();
    appointmentWith($this->paola, $this->ana, ['status' => 'in_progress']);
    $this->actingAs($this->paola->fresh());

    $this->postJson("/api/clients/{$this->ana->id}/notes", document('client-notes', ['body' => 'Primera sesión de peeling.']))->assertCreated();
    $this->putJson("/api/clients/{$this->ana->id}/clinical-history", document('clinical-histories', ['answers' => ['reason' => 'Manchas'], 'complete' => false]))->assertOk();
});

it('does not let the specialist of today edit the personal data nor change who is in charge', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/clients.update")->assertSuccessful();
    appointmentWith($this->paola, $this->ana);
    $inCharge = $this->ana->specialist_id;
    $name = $this->ana->name;
    $this->actingAs($this->paola->fresh());

    $this->patchJson("/api/clients/{$this->ana->id}", document('clients', ['name' => 'Ana Torres'], $this->ana->id))->assertForbidden();
    $this->postJson("/api/clients/{$this->ana->id}/specialist-changes", document('specialist-changes', ['specialist_id' => (string) $this->paola->id]))->assertForbidden();

    expect($this->ana->fresh()->only('name', 'specialist_id'))->toBe(['name' => $name, 'specialist_id' => $inCharge]);
});

it('does not let her book a patient she only attends today, so she cannot take charge of her that way', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.create")->assertSuccessful();
    $this->paola->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    $nobody = Client::factory()->create(['specialist_id' => null]);
    appointmentWith($this->paola, $nobody);
    $service = Service::factory()->create(['area' => 'facial']);

    $this->actingAs($this->paola->fresh())->postJson('/api/appointments', document('appointments', [
        'client_id' => (string) $nobody->id, 'service_id' => (string) $service->id,
        'specialist_id' => (string) $this->paola->id, 'date' => '2026-12-30', 'time' => '11:00',
    ]))->assertJsonApiValidationErrors(['client_id' => 'Elige un paciente.']);

    expect($nobody->fresh()->specialist_id)->toBeNull();
    expect(Appointment::query()->count())->toBe(1);
});

it('tells in each appointment whether she may open the patient\'s file, by the same rule', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.view")->assertSuccessful();
    $mine = Client::factory()->create(['specialist_id' => $this->paola->id]);
    $sofia = Client::factory()->create(['specialist_id' => userWithRole(Role::Specialist)->id]);
    $today = appointmentWith($this->paola, $this->ana, ['starts_at' => '11:00:00', 'ends_at' => '12:00:00']);
    $over = appointmentWith($this->paola, $sofia, ['starts_at' => '09:00:00', 'ends_at' => '10:00:00', 'status' => 'finished']);
    $inHerCharge = appointmentWith($this->paola, $mine, ['starts_at' => '13:00:00', 'ends_at' => '14:00:00', 'status' => 'finished']);
    $tomorrow = appointmentWith($this->paola, $sofia, ['date' => '2026-12-30']);

    $this->actingAs($this->paola->fresh())->getJson('/api/appointments?date=2026-12-29')->assertOk()
        ->assertJsonPath('data.*.id', [(string) $over->id, (string) $today->id, (string) $inHerCharge->id])
        ->assertJsonPath('data.*.attributes.can_view_client', [false, true, true]);
    $this->getJson('/api/appointments?date=2026-12-30')->assertOk()
        ->assertJsonPath('data.*.id', [(string) $tomorrow->id])
        ->assertJsonPath('data.*.attributes.can_view_client', [false]);
});

it('tells whoever sees every patient that she may open any file, and whoever may not see patients that she may not', function (): void {
    $appointment = appointmentWith($this->paola, $this->ana);
    $assistant = userWithRole(Role::Assistant);
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.view")->assertSuccessful();

    $this->getJson('/api/appointments?date=2026-12-29')->assertOk()->assertJsonPath('data.0.attributes.can_view_client', true);
    $this->actingAs($assistant->fresh())->getJson('/api/appointments?date=2026-12-29')->assertOk()
        ->assertJsonPath('data.0.attributes.can_view_client', false);
    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson("/api/appointments/{$appointment->id}", ['data' => ['type' => 'appointments', 'id' => (string) $appointment->id, 'attributes' => ['status' => 'confirmed']]])
        ->assertOk()->assertJsonPath('data.attributes.can_view_client', true);
});
