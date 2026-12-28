<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\ClientSpecialistChange;
use App\Models\Service;
use App\Models\User;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    // Monday 28 December 2026, 10:00 at the clinic.
    $this->travelTo(new DateTimeImmutable('2026-12-28 16:00:00', new DateTimeZone('UTC')));
});

function specialistFor(array $areas, string $name = 'Paola Ríos', string $room = 'Cabina 2'): User
{
    $user = userWithRole(Role::Specialist, ['name' => $name]);
    $user->specialist()->create(['areas' => $areas, 'room' => $room]);

    return $user;
}

function booking(Client $client, Service $service, User $specialist, string $date = '2026-12-29', string $time = '11:00'): array
{
    return document('appointments', [
        'client_id' => (string) $client->id,
        'service_id' => (string) $service->id,
        'specialist_id' => (string) $specialist->id,
        'date' => $date,
        'time' => $time,
    ]);
}

it('books an appointment that takes its duration and price from the service, still to be confirmed', function (): void {
    $paola = specialistFor(['facial']);
    $client = Client::factory()->create(['name' => 'Ana López', 'specialist_id' => $paola->id]);
    $peeling = Service::factory()->create(['name' => 'Peeling químico', 'area' => 'facial', 'duration_minutes' => 45, 'price_cents' => 140050]);

    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', booking($client, $peeling, $paola));

    $response->assertCreated()
        ->assertJsonPath('data.type', 'appointments')
        ->assertJsonPath('data.attributes', [
            'date' => '2026-12-29',
            'starts_at' => '11:00',
            'ends_at' => '11:45',
            'duration_minutes' => 45,
            'price' => 1400.5,
            'status' => 'pending',
            'client_id' => (string) $client->id,
            'client_name' => 'Ana López',
            'service_id' => (string) $peeling->id,
            'service_name' => 'Peeling químico',
            'area' => 'facial',
            'specialist_id' => (string) $paola->id,
            'specialist_name' => 'Paola Ríos',
            'room' => 'Cabina 2',
            'can_view_client' => true,
        ])
        ->assertJsonPath('data.links.self', url('/api/appointments/'.$response->json('data.id')));

    // Changing the service later does not change what this appointment was booked with.
    $peeling->update(['duration_minutes' => 60, 'price_cents' => 150000]);
    $this->getJson('/api/appointments?date=2026-12-29')
        ->assertJsonPath('data.0.attributes.duration_minutes', 45)
        ->assertJsonPath('data.0.attributes.price', 1400.5);
});

it('puts a patient without a specialist in the charge of the one of her first appointment, and logs it', function (): void {
    $paola = specialistFor(['facial']);
    $client = Client::factory()->create(['specialist_id' => null]);
    $assistant = userWithRole(Role::Administrator);

    $this->actingAs($assistant)
        ->postJson('/api/appointments', booking($client, Service::factory()->create(['area' => 'facial']), $paola))
        ->assertCreated();

    expect($client->fresh()->specialist_id)->toBe($paola->id)
        ->and(ClientSpecialistChange::query()->sole()->only('client_id', 'from_id', 'to_id', 'moved_by_id'))
        ->toBe(['client_id' => $client->id, 'from_id' => null, 'to_id' => $paola->id, 'moved_by_id' => $assistant->id]);
});

it('keeps who is in charge when the appointment goes with another specialist', function (): void {
    $paola = specialistFor(['facial']);
    $mariana = specialistFor(['injectable'], 'Mariana Ortega', 'Consultorio 1');
    $client = Client::factory()->create(['specialist_id' => $paola->id]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', booking($client, Service::factory()->create(['area' => 'injectable']), $mariana))
        ->assertCreated()
        ->assertJsonPath('data.attributes.specialist_name', 'Mariana Ortega');

    expect($client->fresh()->specialist_id)->toBe($paola->id)
        ->and(ClientSpecialistChange::query()->count())->toBe(0);
});

it('says what is missing, as in the design', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', document('appointments', ['client_id' => '', 'service_id' => '', 'specialist_id' => '', 'date' => '', 'time' => '']))
        ->assertJsonApiValidationErrors([
            'client_id' => 'Elige un paciente.',
            'service_id' => 'Elige un servicio.',
            'specialist_id' => 'Elige quién la atiende.',
            'date' => 'Elige una fecha.',
            'time' => 'Elige una hora.',
        ]);

    expect(Appointment::query()->count())->toBe(0);
});

it('does not book with a patient, service or specialist it cannot take', function (Closure $change, array $errors): void {
    $paola = specialistFor(['facial']);
    $sent = [
        'client_id' => (string) Client::factory()->create()->id,
        'service_id' => (string) Service::factory()->create(['area' => 'facial'])->id,
        'specialist_id' => (string) $paola->id,
        'date' => '2026-12-29',
        'time' => '11:00',
    ];

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', document('appointments', $change($sent)))
        ->assertJsonApiValidationErrors($errors);

    expect(Appointment::query()->count())->toBe(0);
})->with([
    'unknown patient' => [fn (array $sent): array => [...$sent, 'client_id' => '999'], ['client_id' => 'Elige un paciente.']],
    'unknown service' => [fn (array $sent): array => [...$sent, 'service_id' => '999'], ['service_id' => 'Elige un servicio.']],
    'switched-off service' => [fn (array $sent): array => [...$sent, 'service_id' => (string) Service::factory()->create(['area' => 'facial', 'is_active' => false])->id], ['service_id' => 'Elige un servicio.']],
    'someone who is not a specialist' => [fn (array $sent): array => [...$sent, 'specialist_id' => (string) userWithRole(Role::Assistant)->id], ['specialist_id' => 'Elige quién la atiende.']],
    'a specialist without access' => [fn (array $sent): array => [...$sent, 'specialist_id' => (string) tap(specialistFor(['facial'], 'Lucía Medina'), fn (User $user) => $user->update(['is_active' => false]))->id], ['specialist_id' => 'Elige quién la atiende.']],
    'a specialist of another area' => [fn (array $sent): array => [...$sent, 'specialist_id' => (string) specialistFor(['body'], 'Lucía Medina')->id], ['specialist_id' => 'Elige quién la atiende.']],
]);

it('books only on open days and hours of the clinic', function (string $date, string $time, int $minutes, array $errors): void {
    $paola = specialistFor(['facial']);
    $service = Service::factory()->create(['area' => 'facial', 'duration_minutes' => $minutes]);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', booking(Client::factory()->create(), $service, $paola, $date, $time))
        ->assertJsonApiValidationErrors($errors);

    expect(Appointment::query()->count())->toBe(0);
})->with([
    'a past day' => ['2026-12-26', '11:00', 30, ['date' => 'Elige una fecha.']],
    'a Sunday' => ['2027-01-03', '11:00', 30, ['date' => 'La clínica no abre los domingos.']],
    'not a real day' => ['2026-02-30', '11:00', 30, ['date' => 'Elige una fecha.']],
    'before opening' => ['2026-12-29', '08:45', 30, ['time' => 'Elige una hora.']],
    'off the 15-minute grid' => ['2026-12-29', '11:10', 30, ['time' => 'Elige una hora.']],
    'at closing' => ['2026-12-29', '18:00', 30, ['time' => 'Elige una hora.']],
    'ending after closing' => ['2026-12-29', '17:30', 45, ['time' => 'La cita terminaría después del cierre, a las 18:00.']],
]);

it('books today, and up to the last quarter that ends by closing', function (): void {
    $paola = specialistFor(['facial']);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->postJson('/api/appointments', booking(Client::factory()->create(), Service::factory()->create(['area' => 'facial', 'duration_minutes' => 15]), $paola, '2026-12-28', '17:45'))
        ->assertCreated()
        ->assertJsonPath('data.attributes.ends_at', '18:00');
    $this->postJson('/api/appointments', booking(Client::factory()->create(), Service::factory()->create(['area' => 'facial', 'duration_minutes' => 60]), $paola, '2026-12-29', '09:00'))
        ->assertCreated();
});

it('does not book today at a time that already passed', function (): void {
    $paola = specialistFor(['facial']);
    $service = Service::factory()->create(['area' => 'facial', 'duration_minutes' => 30]);
    $this->actingAs(userWithRole(Role::Administrator));

    // It is 10:00 at the clinic.
    $this->postJson('/api/appointments', booking(Client::factory()->create(), $service, $paola, '2026-12-28', '09:45'))
        ->assertJsonApiValidationErrors(['time' => 'Esa hora ya pasó. Elige una más tarde.']);
    $this->postJson('/api/appointments', booking(Client::factory()->create(), $service, $paola, '2026-12-28', '10:00'))
        ->assertCreated();
});

it('does not book a specialist twice at the same time, as in the design', function (string $time, int $minutes, ?string $error): void {
    $paola = specialistFor(['facial']);
    $ana = Client::factory()->create(['name' => 'Ana López']);
    Appointment::factory()->create(['client_id' => $ana->id, 'specialist_id' => $paola->id, 'date' => '2026-12-29', 'starts_at' => '11:00:00', 'ends_at' => '11:45:00']);

    $response = $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/appointments', booking(
        Client::factory()->create(), Service::factory()->create(['area' => 'facial', 'duration_minutes' => $minutes]), $paola, '2026-12-29', $time,
    ));

    $error === null ? $response->assertCreated() : $response->assertJsonApiValidationErrors(['time' => $error]);
})->with([
    'the same start' => ['11:00', 30, 'Paola Ríos ya atiende a Ana López a las 11:00. Elige otra hora.'],
    'starting during it' => ['11:30', 30, 'Paola Ríos ya atiende a Ana López a las 11:00. Elige otra hora.'],
    'ending during it' => ['10:30', 45, 'Paola Ríos ya atiende a Ana López a las 11:00. Elige otra hora.'],
    'right before it' => ['10:30', 30, null],
    'right after it' => ['11:45', 30, null],
]);

it('suggests another specialist when someone else attends the area', function (): void {
    $paola = specialistFor(['facial']);
    specialistFor(['facial', 'body'], 'Lucía Medina');
    Appointment::factory()->create(['client_id' => Client::factory()->create(['name' => 'Ana López'])->id, 'specialist_id' => $paola->id, 'date' => '2026-12-29', 'starts_at' => '11:00:00', 'ends_at' => '11:30:00']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', booking(Client::factory()->create(), Service::factory()->create(['area' => 'facial']), $paola, '2026-12-29', '11:00'))
        ->assertJsonApiValidationErrors(['time' => 'Paola Ríos ya atiende a Ana López a las 11:00. Elige otra hora u otra especialista.']);
});

it('takes the time of an appointment the patient did not come to, or of another specialist or day', function (): void {
    $paola = specialistFor(['facial']);
    Appointment::factory()->create(['specialist_id' => $paola->id, 'date' => '2026-12-29', 'starts_at' => '11:00:00', 'ends_at' => '11:30:00', 'status' => 'no_show']);
    Appointment::factory()->create(['specialist_id' => specialistFor(['facial'], 'Lucía Medina')->id, 'date' => '2026-12-29', 'starts_at' => '11:00:00', 'ends_at' => '11:30:00']);
    Appointment::factory()->create(['specialist_id' => $paola->id, 'date' => '2026-12-30', 'starts_at' => '11:00:00', 'ends_at' => '11:30:00']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/appointments', booking(Client::factory()->create(), Service::factory()->create(['area' => 'facial']), $paola, '2026-12-29', '11:00'))
        ->assertCreated();
});
