<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
    $this->client = Client::factory()->create(['name' => 'Ana López']);
});

function visitOn(Client $client, string $date): void
{
    Appointment::factory()->for($client)->create(['date' => $date, 'status' => AppointmentStatus::Finished]);
}

it('counts the finished appointments of each client as visits, with the day of the latest', function (): void {
    visitOn($this->client, '2026-12-22');
    visitOn($this->client, '2026-11-03');
    visitOn(Client::factory()->create(['name' => 'Berta Ruiz']), '2026-12-24');

    $this->actingAs($this->admin)->getJson('/api/clients')
        ->assertOk()
        ->assertJsonPath('data.0.attributes.visits_count', 2)
        ->assertJsonPath('data.0.attributes.last_visit_on', '2026-12-22')
        ->assertJsonPath('data.1.attributes.visits_count', 1)
        ->assertJsonPath('data.1.attributes.last_visit_on', '2026-12-24');

    $this->getJson('/api/clients/'.$this->client->id)
        ->assertOk()
        ->assertJsonPath('data.attributes.visits_count', 2)
        ->assertJsonPath('data.attributes.last_visit_on', '2026-12-22');
});

it('does not count an appointment that is not finished', function (AppointmentStatus $status): void {
    Appointment::factory()->for($this->client)->create(['status' => $status]);

    $this->actingAs($this->admin)->getJson('/api/clients/'.$this->client->id)
        ->assertOk()
        ->assertJsonPath('data.attributes.visits_count', 0)
        ->assertJsonPath('data.attributes.last_visit_on', null);
})->with(array_values(array_filter(
    AppointmentStatus::cases(),
    fn (AppointmentStatus $status): bool => $status !== AppointmentStatus::Finished,
)));

it('answers with the visits when the personal data is corrected, and none for a new client', function (): void {
    visitOn($this->client, '2026-12-22');
    $attributes = ['name' => 'Ana López Ruiz', 'sex' => 'female', 'phone' => '5512345678'];

    $this->actingAs($this->admin)
        ->patchJson('/api/clients/'.$this->client->id, ['data' => ['type' => 'clients', 'id' => (string) $this->client->id, 'attributes' => $attributes]])
        ->assertOk()
        ->assertJsonPath('data.attributes.visits_count', 1)
        ->assertJsonPath('data.attributes.last_visit_on', '2026-12-22');

    $this->postJson('/api/clients', ['data' => ['type' => 'clients', 'attributes' => ['name' => 'Berta Ruiz', ...array_slice($attributes, 1)]]])
        ->assertCreated()
        ->assertJsonPath('data.attributes.visits_count', 0)
        ->assertJsonPath('data.attributes.last_visit_on', null);
});

it('asks for the visits of a page of clients at once, not one by one', function (): void {
    $queries = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($this->admin)->getJson('/api/clients')->assertOk();

        return count(DB::getQueryLog());
    };
    $queries();
    $one = $queries();
    Client::factory()->count(5)->create();

    expect($queries())->toBe($one);
});
