<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClientSpecialistChange;
use App\Models\User;
use App\Modules\Users\Enums\Role;

function specialistWithPatients(string $name, Role $role, int $patients): User
{
    $specialist = userWithRole($role, ['name' => $name]);
    $specialist->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    foreach (range(1, $patients) as $i) {
        $client = Client::factory()->create();
        $client->specialist_id = $specialist->id;
        $client->save();
    }

    return $specialist;
}

it('asks who keeps her patients before she stops being a specialist', function (): void {
    $mariana = specialistWithPatients('Dra. Mariana Ortega', Role::Administrator, 2);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => null], (string) $mariana->id))
        ->assertJsonApiValidationErrors(['hand_over_to' => 'Elige quién se queda con sus pacientes.']);

    expect($mariana->specialist()->exists())->toBeTrue();
});

it('hands her patients over and records each move', function (?string $to): void {
    $mariana = specialistWithPatients('Dra. Mariana Ortega', Role::Administrator, 2);
    $paola = specialistWithPatients('Paola Ríos', Role::Specialist, 1);
    $handOver = $to === 'paola' ? (string) $paola->id : null;

    $this->actingAs(userWithRole(Role::Administrator, ['name' => 'Ana Torres']))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => null, 'hand_over_to' => $handOver], (string) $mariana->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist', null);

    expect($mariana->patientsInCharge()->count())->toBe(0)
        ->and(Client::query()->where('specialist_id', $to === 'paola' ? $paola->id : null)->count())->toBe($to === 'paola' ? 3 : 2)
        ->and(ClientSpecialistChange::query()->where('from_id', $mariana->id)->where('to_id', $to === 'paola' ? $paola->id : null)->count())->toBe(2);
})->with(['to another specialist' => ['paola'], 'to nobody' => [null]]);

it('hands her patients over only to another specialist with access', function (string $who): void {
    $mariana = specialistWithPatients('Dra. Mariana Ortega', Role::Administrator, 1);
    $to = match ($who) {
        'herself' => $mariana,
        'not a specialist' => userWithRole(Role::Assistant),
        'suspended' => specialistWithPatients('Karla Medina', Role::Specialist, 1)->forceFill(['is_active' => false]),
    };
    $to->save();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => null, 'hand_over_to' => (string) $to->id], (string) $mariana->id))
        ->assertJsonApiValidationErrors(['hand_over_to' => 'Elige a otra especialista.']);

    expect($mariana->specialist()->exists())->toBeTrue()->and($mariana->patientsInCharge()->count())->toBe(1);
})->with(['herself', 'not a specialist', 'suspended']);

it('asks for her new role when her role was «Especialista»', function (array $attributes): void {
    $karla = specialistWithPatients('Karla Medina', Role::Specialist, 1);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$karla->id, document('users', ['specialist' => null, 'hand_over_to' => null, ...$attributes], (string) $karla->id))
        ->assertJsonApiValidationErrors(['role' => 'Elige su nuevo rol.']);

    expect($karla->specialist()->exists())->toBeTrue();
})->with(['no role' => [[]], 'the same role' => [['role' => 'Especialista']]]);

it('gives her the new role while she stops being a specialist', function (): void {
    $karla = specialistWithPatients('Karla Medina', Role::Specialist, 1);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$karla->id, document('users', ['specialist' => null, 'hand_over_to' => null, 'role' => 'Asistente'], (string) $karla->id))
        ->assertOk();

    expect($karla->fresh()?->hasRole('Asistente'))->toBeTrue()->and($karla->specialist()->exists())->toBeFalse();
});
