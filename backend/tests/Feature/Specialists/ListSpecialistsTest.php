<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

it('lists the specialists with their areas and room, by name', function (): void {
    $paola = userWithRole(Role::Specialist, ['name' => 'Paola Ríos']);
    $paola->specialist()->create(['areas' => ['facial'], 'room' => 'Cabina 2']);
    $mariana = userWithRole(Role::Administrator, ['name' => 'Dra. Mariana Ortega']);
    $mariana->specialist()->create(['areas' => ['body', 'injectable'], 'room' => 'Consultorio 1']);
    userWithRole(Role::Assistant, ['name' => 'Ana Torres']);
    Client::factory()->count(2)->create(['specialist_id' => $mariana->id]);
    Client::factory()->create();

    $this->actingAs($mariana)
        ->getJson('/api/specialists')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0', [
            'id' => (string) $mariana->id,
            'type' => 'specialists',
            'attributes' => ['name' => 'Dra. Mariana Ortega', 'areas' => ['injectable', 'body'], 'room' => 'Consultorio 1', 'patients' => 2],
        ])
        ->assertJsonPath('data.1.attributes.name', 'Paola Ríos')
        ->assertJsonPath('data.1.attributes.patients', 0);
});

it('does not offer a specialist whose access is suspended', function (): void {
    $karla = userWithRole(Role::Specialist, ['name' => 'Karla Medina', 'is_active' => false]);
    $karla->specialist()->create(['areas' => ['body'], 'room' => 'Cabina 3']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/specialists')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('counts the patients of every specialist without a query per specialist', function (): void {
    $admin = userWithRole(Role::Administrator);
    $queriesFor = function () use ($admin): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($admin)->getJson('/api/specialists')->assertOk();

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

it('lists the specialists to whoever sees the patients or the agenda, for its columns', function (string $permission): void {
    $assistant = userWithRole(Role::Assistant);
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');

    $this->actingAs($assistant)->getJson('/api/specialists')->assertForbidden();

    app(RolePermissionService::class)->grant($role, $permission);
    $this->actingAs($assistant->fresh())->getJson('/api/specialists')->assertOk();
})->with(['clients.view', 'appointments.view']);
