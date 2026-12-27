<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

it('makes someone a specialist with the areas she attends and her room', function (): void {
    $mariana = userWithRole(Role::Specialist);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', [
            'specialist' => ['areas' => ['facial', 'injectable', 'body'], 'room' => 'Consultorio 1'],
        ], (string) $mariana->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist', ['areas' => ['facial', 'injectable', 'body'], 'room' => 'Consultorio 1', 'patients' => 0]);

    $this->getJson('/api/users')
        ->assertJsonPath('data.0.attributes.specialist', ['areas' => ['facial', 'injectable', 'body'], 'room' => 'Consultorio 1', 'patients' => 0])
        ->assertJsonPath('data.1.attributes.specialist', null);
});

it('stops someone being a specialist', function (): void {
    $mariana = userWithRole(Role::Specialist);
    $mariana->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => null, 'role' => 'Asistente'], (string) $mariana->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist', null);

    expect($mariana->specialist()->exists())->toBeFalse();
});

it('lets the administrator be a specialist herself', function (): void {
    $owner = userWithRole(Role::Administrator);

    $this->actingAs($owner)
        ->patchJson('/api/users/'.$owner->id, document('users', ['specialist' => ['areas' => ['injectable'], 'room' => 'Consultorio 1']], (string) $owner->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist.areas', ['injectable']);
});

it('asks for at least one known area and a room', function (array $profile, string $field, string $message): void {
    $mariana = userWithRole(Role::Specialist);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => $profile], (string) $mariana->id))
        ->assertJsonApiValidationErrors([$field => $message]);
})->with([
    'no area' => [['areas' => [], 'room' => 'Cabina 2'], 'specialist/areas', 'Elige al menos un área.'],
    'unknown area' => [['areas' => ['nails'], 'room' => 'Cabina 2'], 'specialist/areas/0', 'Elige facial, inyectables o corporales.'],
    'no room' => [['areas' => ['facial']], 'specialist/room', 'Escribe su cabina o consultorio.'],
]);

it('does not take an empty profile, nor wipe the one she has', function (mixed $profile): void {
    $mariana = userWithRole(Role::Specialist);
    $mariana->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$mariana->id, document('users', ['specialist' => $profile], (string) $mariana->id))
        ->assertJsonApiValidationErrors(['specialist/areas' => 'Elige al menos un área.', 'specialist/room' => 'Escribe su cabina o consultorio.']);

    expect($mariana->specialist()->first()?->only(['areas', 'room']))->toBe(['areas' => ['facial'], 'room' => 'Cabina 2']);
})->with([
    'an empty object' => [new stdClass],
    'an empty list' => [[]],
]);

it('counts every specialist in the users list, not only the ones on the page', function (): void {
    $admin = userWithRole(Role::Administrator);
    foreach (range(1, 3) as $i) {
        userWithRole(Role::Specialist)->specialist()->create(['areas' => ['facial'], 'room' => "Cabina $i"]);
    }
    userWithRole(Role::Assistant);

    $this->actingAs($admin)
        ->getJson('/api/users?page[size]=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.specialists', 3);
});

it('says how many patients each specialist has in her charge', function (): void {
    $admin = userWithRole(Role::Administrator);
    $specialist = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $specialist->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 1']);
    Client::factory()->count(2)->create(['specialist_id' => $specialist->id]);
    Client::factory()->create();

    $users = collect($this->actingAs($admin)->getJson('/api/users')->assertOk()->json('data'));

    expect($users->firstWhere('id', (string) $specialist->id)['attributes']['specialist'])
        ->toBe(['areas' => ['facial'], 'room' => 'Cabina 1', 'patients' => 2]);
});

it('counts the patients of every specialist on the list without a query per row', function (): void {
    $admin = userWithRole(Role::Administrator);
    $queriesFor = function () use ($admin): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($admin)->getJson('/api/users')->assertOk();

        return count(DB::getQueryLog());
    };
    userWithRole(Role::Specialist)->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 1']);
    $queriesFor();
    $withOne = $queriesFor();

    foreach (range(2, 4) as $i) {
        userWithRole(Role::Specialist)->specialist()->create(['areas' => ['facial'], 'room' => "Cabina $i"]);
    }

    expect($queriesFor())->toBe($withOne);
});

it('gives the role «Especialista» and her profile in one change', function (): void {
    $admin = userWithRole(Role::Administrator);
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($admin)
        ->patchJson("/api/users/{$assistant->id}", document('users', [
            'role' => 'Especialista',
            'specialist' => ['areas' => ['facial'], 'room' => 'Cabina 2'],
        ], (string) $assistant->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.specialist', ['areas' => ['facial'], 'room' => 'Cabina 2', 'patients' => 0]);

    expect($assistant->fresh()->hasRole(Role::Specialist->value))->toBeTrue();
});

it('invites a specialist with the areas she attends and her room', function (): void {
    Notification::fake();
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)
        ->postJson('/api/users', document('users', [
            'name' => 'Lucía Vera',
            'email' => 'lucia@belleclinique.test',
            'role' => 'Especialista',
            'specialist' => ['areas' => ['body', 'facial'], 'room' => 'Cabina 3'],
        ]))
        ->assertCreated()
        ->assertJsonPath('data.attributes.specialist', ['areas' => ['facial', 'body'], 'room' => 'Cabina 3', 'patients' => 0]);
});

it('asks for her areas and room when inviting a specialist without them', function (): void {
    Notification::fake();
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)
        ->postJson('/api/users', document('users', [
            'name' => 'Lucía Vera',
            'email' => 'lucia@belleclinique.test',
            'role' => 'Especialista',
        ]))
        ->assertJsonApiValidationErrors([
            'specialist/areas' => 'Elige al menos un área.',
            'specialist/room' => 'Escribe su cabina o consultorio.',
        ]);

    expect(User::query()->where('email', 'lucia@belleclinique.test')->exists())->toBeFalse();
});
