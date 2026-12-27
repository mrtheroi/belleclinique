<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\User;
use App\Modules\Users\Enums\Role;

function specialistNamed(string $name): User
{
    $user = userWithRole(Role::Specialist, ['name' => $name]);
    $user->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);

    return $user;
}

it('lists the appointments of one day in the order they start', function (): void {
    $paola = specialistNamed('Paola Ríos');
    $late = Appointment::factory()->create(['specialist_id' => $paola->id, 'starts_at' => '16:00:00', 'ends_at' => '16:30:00']);
    $early = Appointment::factory()->create(['specialist_id' => $paola->id, 'starts_at' => '09:30:00', 'ends_at' => '10:00:00']);
    Appointment::factory()->create(['specialist_id' => $paola->id, 'date' => '2026-12-30']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/appointments?date=2026-12-29')
        ->assertOk()
        ->assertJsonPath('data.*.id', [(string) $early->id, (string) $late->id])
        ->assertJsonPath('links.self', url('/api/appointments?date=2026-12-29'));
});

it('shows a specialist only her own appointments', function (): void {
    $paola = specialistNamed('Paola Ríos');
    $hers = Appointment::factory()->create(['specialist_id' => $paola->id]);
    Appointment::factory()->create(['specialist_id' => specialistNamed('Lucía Medina')->id]);
    $role = Spatie\Permission\Models\Role::findByName(Role::Specialist->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.view")->assertSuccessful();

    $this->actingAs($paola->fresh())
        ->getJson('/api/appointments?date=2026-12-29')
        ->assertOk()
        ->assertJsonPath('data.*.id', [(string) $hers->id]);
});

it('asks for the day', function (?string $date): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/appointments'.($date === null ? '' : '?date='.$date))
        ->assertJsonApiValidationErrors(['date' => 'Elige una fecha.']);
})->with([null, '29/12/2026']);

it('lets an assistant see and book appointments only when her role can', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)->getJson('/api/appointments?date=2026-12-29')->assertForbidden();
    $this->actingAs($assistant)->postJson('/api/appointments', document('appointments', []))->assertForbidden();

    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Administrator))->putJson("/api/roles/{$role->id}/permissions/appointments.view")->assertSuccessful();

    $this->actingAs($assistant->fresh())->getJson('/api/appointments?date=2026-12-29')->assertOk();
    $this->actingAs($assistant->fresh())->postJson('/api/appointments', document('appointments', []))->assertForbidden();
});
