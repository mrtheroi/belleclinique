<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

it('corrects the personal data of a client', function (): void {
    Carbon::setTestNow('2026-12-01 18:00:00');
    $client = Client::factory()->create();
    Carbon::setTestNow('2026-12-23 10:00:00');
    $corrected = clientAttributes(['name' => 'Lucía Fernández Ruiz', 'marital_status' => 'single', 'phone' => '5587654321']);

    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', $corrected, $client->id));

    $response->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'clients',
                'id' => (string) $client->id,
                'attributes' => [...$corrected, 'age' => 36, 'registered_on' => '2026-12-01', 'visits_count' => 0, 'last_visit_on' => null, 'clinical_history_status' => null, 'photos_consent_signed' => false, 'specialist' => null],
                'links' => ['self' => url('/api/clients/'.$client->id)],
            ],
            'links' => ['self' => url('/api/clients/'.$client->id)],
        ]);
    // The order of the attributes in the document does not matter.
    expect($this->getJson('/api/clients/'.$client->id)->json('data.attributes'))->toEqual([...$corrected, 'age' => 36, 'registered_on' => '2026-12-01', 'visits_count' => 0, 'last_visit_on' => null, 'clinical_history_status' => null, 'photos_consent_signed' => false, 'specialist' => null]);
});

it('finds the client by the corrected name', function (): void {
    $client = Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['name' => 'Lucía Peña Ruiz']), $client->id))->assertOk();

    $this->getJson('/api/clients?filter[search]=pena')->assertJsonPath('data.0.id', (string) $client->id);
    $this->getJson('/api/clients?filter[search]=ortiz')->assertJsonCount(0, 'data');
});

it('lets an assistant correct clients only when their role can update them', function (): void {
    $client = Client::factory()->create();
    $before = $client->only(['name', 'phone']);
    $assistant = userWithRole(Role::Assistant);
    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.create');

    $this->actingAs($assistant->fresh())
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertForbidden();
    expect($client->fresh()?->only(['name', 'phone']))->toBe($before);

    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.update');

    $this->actingAs($assistant->fresh())
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertOk();
});

it('keeps guests and inactive users out', function (): void {
    $client = Client::factory()->create();

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))->assertUnauthorized();

    $this->actingAs(userWithRole(Role::Administrator, ['is_active' => false]))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertUnauthorized();
});

it('uses the same rules and messages as registering a client', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['name' => 'Lucía', 'phone' => '55123']), $client->id))
        ->assertJsonApiValidationErrors([
            'name' => 'Escribe nombre y apellido.',
            'phone' => 'El teléfono debe tener 10 dígitos.',
        ]);
});

it('only accepts a document about this same client', function (): void {
    $client = Client::factory()->create();
    $other = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $other->id))
        ->assertUnprocessable()
        ->assertJsonPath('errors.0.source.pointer', '/data/id')
        ->assertJsonPath('errors.0.detail', 'El id del documento debe ser «'.$client->id.'».');
    $this->patchJson('/api/clients/'.$client->id, document('users', clientAttributes(), $client->id))->assertUnprocessable();
    expect($other->fresh()?->name)->not->toBe('Lucía Fernández Ortiz');
});

it('says so when the client does not exist', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/999', document('clients', clientAttributes(), 999))
        ->assertNotFound();
});

function grantAssistant(string $permission): void
{
    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), $permission);
}

it('ignores non-fillable columns sent as attributes and keeps search_name in sync', function (): void {
    Carbon::setTestNow('2026-12-01 18:00:00');
    $client = Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);
    $other = Client::factory()->create();
    Carbon::setTestNow('2026-12-23 10:00:00');
    $rowBefore = (array) DB::table('clients')->where('id', $client->id)->first();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes([
            'name' => 'Ana Peña Ruiz',
            'search_name' => 'hacked',
            'id' => $other->id,
            'created_at' => '2000-01-01 00:00:00',
            'registered_on' => '2000-01-01',
            'age' => 99,
        ]), $client->id))
        ->assertOk()
        ->assertJsonPath('data.id', (string) $client->id)
        ->assertJsonPath('data.attributes.registered_on', '2026-12-01');

    $row = (array) DB::table('clients')->where('id', $client->id)->first();
    expect($row['search_name'])->toBe('ana pena ruiz')
        ->and($row['created_at'])->toBe($rowBefore['created_at'])
        ->and(DB::table('clients')->count())->toBe(2)
        ->and(DB::table('clients')->where('id', $other->id)->value('name'))->toBe($other->name);
});

it('the response is exactly the show document', function (): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator));

    $patched = $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))->assertOk()->json();

    expect($patched)->toBe($this->getJson('/api/clients/'.$client->id)->json());
});

it('an assistant with only clients.view cannot correct, and nothing changes', function (): void {
    $client = Client::factory()->create();
    $before = (array) DB::table('clients')->where('id', $client->id)->first();
    grantAssistant('clients.view');
    grantAssistant('records.view');
    grantAssistant('records.create');

    $this->actingAs(userWithRole(Role::Assistant))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertForbidden();

    expect((array) DB::table('clients')->where('id', $client->id)->first())->toBe($before);
});

it('an inactive user who holds clients.update is still kept out', function (): void {
    $client = Client::factory()->create();
    grantAssistant('clients.update');

    $this->actingAs(userWithRole(Role::Assistant, ['is_active' => false]))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))
        ->assertUnauthorized();
});

it('rejects documents without id, numeric id, or no data, and changes nothing', function (array $body): void {
    $client = Client::factory()->create();
    $before = (array) DB::table('clients')->where('id', $client->id)->first();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, $body)
        ->assertUnprocessable();

    expect((array) DB::table('clients')->where('id', $client->id)->first())->toBe($before);
})->with([
    'no id' => fn () => document('clients', clientAttributes()),
    'numeric id' => fn () => ['data' => ['type' => 'clients', 'id' => 1, 'attributes' => clientAttributes()]],
    'flat body' => fn () => clientAttributes(),
]);

it('rejects a document without the required phone', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', ['name' => 'Ana Peña Ruiz'], $client->id))
        ->assertJsonApiValidationErrors(['phone' => 'El teléfono debe tener 10 dígitos.']);
});

it('tidies the input like registering (phone, email, spaces)', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes([
            'name' => '  Ana   Peña  ', 'phone' => '(55) 1234-5678', 'email' => ' ANA@Example.com ',
        ]), $client->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.name', 'Ana Peña')
        ->assertJsonPath('data.attributes.phone', '5512345678')
        ->assertJsonPath('data.attributes.email', 'ana@example.com');
});

it('has no PUT route for a client', function (): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator));

    $this->putJson('/api/clients/'.$client->id, document('clients', clientAttributes(), $client->id))->assertStatus(405);
});

it('keeps the stored allergy when someone who cannot see clinical records corrects the data', function (): void {
    $client = Client::factory()->create(['has_allergies' => true, 'allergies' => 'Penicilina']);
    grantAssistant('clients.view');
    grantAssistant('clients.update');

    $response = $this->actingAs(userWithRole(Role::Assistant))
        ->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['has_allergies' => false, 'allergies' => null]), $client->id))
        ->assertOk();

    expect($response->json('data.attributes'))->not->toHaveKey('has_allergies')->not->toHaveKey('allergies');
    expect($client->fresh()?->only('has_allergies', 'allergies'))->toBe(['has_allergies' => true, 'allergies' => 'Penicilina']);
});

it('shows the allergies to people who can see the clinical records', function (): void {
    $client = Client::factory()->create(['has_allergies' => true, 'allergies' => 'Penicilina']);
    grantAssistant('clients.view');
    grantAssistant('records.view');

    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/clients/'.$client->id)
        ->assertJsonPath('data.attributes.has_allergies', true)
        ->assertJsonPath('data.attributes.allergies', 'Penicilina');
});
