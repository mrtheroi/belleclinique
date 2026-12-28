<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
    $this->client = Client::factory()->create();
});

/**
 * @param  array<string, mixed>  $attributes
 */
function sessionOf(Client $client, array $attributes = []): Appointment
{
    return Appointment::factory()->for($client)->create(['status' => AppointmentStatus::Finished, ...$attributes]);
}

function allowRole(Role $role, string ...$permissions): void
{
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)->grant(Spatie\Permission\Models\Role::findByName($role->value, 'web'), $permission);
    }
}

it('lists the sessions of a patient, newest first, with what the appointment says', function (): void {
    $older = sessionOf($this->client, [
        'date' => '2026-11-24',
        'service_id' => Service::factory()->create(['name' => 'Hidratación facial'])->id,
        'specialist_id' => User::factory()->create(['name' => 'Paola Ríos'])->id,
    ]);
    $morning = sessionOf($this->client, ['date' => '2026-12-22', 'starts_at' => '09:00:00']);
    $noon = sessionOf($this->client, ['date' => '2026-12-22', 'starts_at' => '12:00:00', 'status' => AppointmentStatus::InProgress]);
    sessionOf(Client::factory()->create());

    $this->actingAs($this->admin)->getJson("/api/clients/{$this->client->id}/sessions")
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('data.*.id', [(string) $noon->id, (string) $morning->id, (string) $older->id])
        ->assertJsonPath('data.0.attributes.status', 'in_progress')
        ->assertJsonPath('data.2', [
            'id' => (string) $older->id,
            'type' => 'treatment-sessions',
            'attributes' => [
                'date' => '2026-11-24',
                'status' => 'finished',
                'service_name' => 'Hidratación facial',
                'specialist_name' => 'Paola Ríos',
                'recorded' => false,
                'revision' => 0,
                'lot' => null,
                'dose' => null,
                'note' => null,
            ],
        ]);
});

it('leaves out the appointments that are not a session', function (AppointmentStatus $status): void {
    sessionOf($this->client, ['status' => $status]);

    $this->actingAs($this->admin)->getJson("/api/clients/{$this->client->id}/sessions")->assertOk()->assertJsonCount(0, 'data');
})->with([AppointmentStatus::Pending, AppointmentStatus::Confirmed, AppointmentStatus::Waiting, AppointmentStatus::NoShow, AppointmentStatus::Cancelled]);

it('shows the sessions only to whoever may see the clinical records', function (): void {
    allowRole(Role::Assistant, 'clients.view');
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson("/api/clients/{$this->client->id}/sessions")->assertForbidden();

    allowRole(Role::Assistant, 'records.view');
    $this->actingAs($assistant->fresh())->getJson("/api/clients/{$this->client->id}/sessions")->assertOk();
});

/**
 * Saves it as whoever just opened it does, unless the attributes say which revision they saw.
 *
 * @param  array<string, mixed>  $attributes
 */
function saveSession(Client $client, Appointment $appointment, array $attributes): TestResponse
{
    $attributes += ['revision' => (int) DB::table('treatment_records')->where('appointment_id', $appointment->id)->value('revision')];

    return test()->putJson("/api/clients/{$client->id}/sessions/{$appointment->id}", document('treatment-sessions', $attributes, $appointment->id));
}

it('captures what was applied in a session, while it is under way or once it is finished', function (AppointmentStatus $status): void {
    $session = sessionOf($this->client, ['status' => $status]);

    $this->actingAs($this->admin);
    saveSession($this->client, $session, ['lot' => ' L-2240 ', 'dose' => '24 U', 'note' => 'Frente y entrecejo.'])
        ->assertOk()
        ->assertJsonPath('data.id', (string) $session->id)
        ->assertJsonPath('data.attributes.recorded', true)
        ->assertJsonPath('data.attributes.lot', 'L-2240')
        ->assertJsonPath('data.attributes.dose', '24 U')
        ->assertJsonPath('data.attributes.note', 'Frente y entrecejo.');

    $this->getJson("/api/clients/{$this->client->id}/sessions")->assertJsonPath('data.0.attributes.lot', 'L-2240');
    $this->assertDatabaseHas('treatment_records', ['appointment_id' => $session->id, 'recorded_by_id' => $this->admin->id]);
})->with([AppointmentStatus::InProgress, AppointmentStatus::Finished]);

it('corrects a captured session in place, keeping who did it last', function (): void {
    $session = sessionOf($this->client);
    $this->actingAs($this->admin);
    saveSession($this->client, $session, ['lot' => 'L-2240', 'dose' => '24 U', 'note' => 'Frente.'])->assertOk();

    $other = userWithRole(Role::Administrator);
    $this->actingAs($other);
    saveSession($this->client, $session, ['lot' => '', 'dose' => null, 'note' => 'Sin producto.'])
        ->assertOk()
        ->assertJsonPath('data.attributes.lot', null)
        ->assertJsonPath('data.attributes.dose', null)
        ->assertJsonPath('data.attributes.note', 'Sin producto.');

    $this->assertDatabaseCount('treatment_records', 1);
    $this->assertDatabaseHas('treatment_records', ['appointment_id' => $session->id, 'recorded_by_id' => $other->id]);
});

it('asks for at least one thing to capture, within its length', function (array $attributes, array $errors): void {
    $this->actingAs($this->admin);

    saveSession($this->client, sessionOf($this->client), $attributes)->assertJsonApiValidationErrors($errors);
    $this->assertDatabaseCount('treatment_records', 0);
})->with([
    'nothing' => [[], ['note' => 'Escribe el lote, la dosis o una nota.']],
    'blanks' => [['lot' => ' ', 'dose' => '', 'note' => '  '], ['note' => 'Escribe el lote, la dosis o una nota.']],
    'long lot' => [['lot' => str_repeat('L', 101)], ['lot' => 'El lote es demasiado largo.']],
    'long dose' => [['dose' => str_repeat('1', 101)], ['dose' => 'La dosis es demasiado larga.']],
    'long note' => [['note' => str_repeat('n', 5001)], ['note' => 'La nota es demasiado larga.']],
    'no revision' => [['note' => 'Hecho.', 'revision' => null], ['revision' => 'Falta indicar qué versión de la sesión se está cambiando.']],
    'not a text' => [['lot' => ['L-1']], ['lot' => 'El lote debe ser un texto.']],
]);

it('answers 404 for an appointment that is not a session of that patient', function (Closure $appointment): void {
    $this->actingAs($this->admin);

    saveSession($this->client, $appointment($this->client), ['note' => 'Hecho.'])->assertNotFound();
    $this->assertDatabaseCount('treatment_records', 0);
})->with([
    'of another patient' => [fn (Client $client) => sessionOf(Client::factory()->create())],
    'not started' => [fn (Client $client) => sessionOf($client, ['status' => AppointmentStatus::Waiting])],
    'cancelled' => [fn (Client $client) => sessionOf($client, ['status' => AppointmentStatus::Cancelled])],
]);

it('needs records.create to capture, and also records.update to change a captured one', function (): void {
    allowRole(Role::Assistant, 'clients.view', 'records.view');
    $session = sessionOf($this->client);
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant);
    saveSession($this->client, $session, ['note' => 'Uno.'])->assertForbidden();

    allowRole(Role::Assistant, 'records.create');
    $this->actingAs($assistant->fresh());
    saveSession($this->client, $session, ['note' => 'Uno.'])->assertOk();
    saveSession($this->client, $session, ['note' => 'Dos.'])->assertForbidden();
    $this->assertDatabaseHas('treatment_records', ['note' => 'Uno.']);

    allowRole(Role::Assistant, 'records.update');
    $this->actingAs($assistant->fresh());
    saveSession($this->client, $session, ['note' => 'Dos.'])->assertOk();
});

it('lets a specialist who only attends her today capture it until the appointment ends', function (): void {
    allowRole(Role::Specialist, 'clients.view', 'records.view', 'records.create');
    $paola = userWithRole(Role::Specialist);
    $today = CarbonImmutable::now(config()->string('clinic.timezone'))->toDateString();
    $session = sessionOf($this->client, ['date' => $today, 'specialist_id' => $paola->id, 'status' => AppointmentStatus::InProgress]);

    $this->actingAs($paola->fresh());
    saveSession($this->client, $session, ['lot' => 'L-3188'])->assertOk();

    $session->forceFill(['status' => AppointmentStatus::Finished])->save();
    $this->getJson("/api/clients/{$this->client->id}/sessions")->assertNotFound();
    saveSession($this->client, $session, ['lot' => 'L-1'])->assertNotFound();
});

it('lets the specialist in charge capture a session another one attended', function (): void {
    allowRole(Role::Specialist, 'clients.view', 'records.view', 'records.create');
    $mariana = userWithRole(Role::Specialist);
    $patient = Client::factory()->create(['specialist_id' => $mariana->id]);
    $session = sessionOf($patient, ['specialist_id' => userWithRole(Role::Specialist)->id]);

    $this->actingAs($mariana->fresh());
    saveSession($patient, $session, ['note' => 'La atendió Paola.'])->assertOk();
});

it('refuses to save over what someone else saved meanwhile, whatever the role', function (int $captures): void {
    allowRole(Role::Assistant, 'clients.view', 'records.view', 'records.create');
    $session = sessionOf($this->client);
    $this->actingAs($this->admin);
    foreach (range(1, $captures) as $_) {
        saveSession($this->client, $session, ['lot' => 'L-2240', 'dose' => '24 U'])->assertOk();
    }

    $stale = ['note' => 'Sin molestias.', 'revision' => $captures - 1];
    $message = ['revision' => 'Alguien más guardó esta sesión mientras la capturabas. Ciérrala y revisa lo que anotó.'];
    saveSession($this->client, $session, $stale)->assertJsonApiValidationErrors($message);
    $this->actingAs(userWithRole(Role::Assistant));
    saveSession($this->client, $session, $stale)->assertJsonApiValidationErrors($message);

    $this->getJson("/api/clients/{$this->client->id}/sessions")
        ->assertJsonPath('data.0.attributes.lot', 'L-2240')
        ->assertJsonPath('data.0.attributes.note', null)
        ->assertJsonPath('data.0.attributes.revision', $captures);
})->with(['first captured' => 1, 'corrected' => 2]);
