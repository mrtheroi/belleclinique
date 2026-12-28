<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

function grantRolePermissions(string ...$permissions): void
{
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)
            ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), $permission);
    }
}

function insertOldFormatClients(array $allergies): void
{
    $migration = require database_path('migrations/2026_12_24_120000_make_client_data_optional.php');
    $migration->down();
    foreach ($allergies as $i => $text) {
        DB::table('clients')->insert([
            'name' => "Ana N{$i}", 'search_name' => "ana n{$i}", 'birth_date' => '1990-05-14', 'marital_status' => 'married',
            'occupation' => 'X', 'language' => 'Español', 'religion' => 'Católica', 'address' => 'Centro',
            'allergies' => $text, 'phone' => '5512345678', 'email' => 'a@example.com', 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    $migration->up();
}

// S15 migration: «no allergies» variants
it('migration: no-allergy variants become has_allergies false', function (string $text): void {
    insertOldFormatClients([$text]);
    expect((array) DB::table('clients')->first(['has_allergies', 'allergies']))->toBe(['has_allergies' => 0, 'allergies' => null]);
})->with(['Ninguna', 'NINGUNA', ' ninguna ', 'Ninguno.', 'No', 'no.', 'Negada', 'negadas', 'Niega', "ninguna\n"]);

it('migration: real allergy texts stay yes with the text', function (string $text): void {
    insertOldFormatClients([$text]);
    expect((array) DB::table('clients')->first(['has_allergies', 'allergies']))->toBe(['has_allergies' => 1, 'allergies' => $text]);
})->with(['Penicilina', 'Nopal', 'No tolera la aspirina', 'Ninguna conocida']);

// Advisory: phrases a user may have typed meaning «none» that become «yes»
it('migration: down then up round trip on new rows keeps "no" as no', function (): void {
    Client::factory()->create(['has_allergies' => false, 'allergies' => null]);
    Client::factory()->create(['name' => 'Bea Dos', 'has_allergies' => true, 'allergies' => 'Polen']);
    $migration = require database_path('migrations/2026_12_24_120000_make_client_data_optional.php');
    $migration->down();
    expect(DB::table('clients')->orderBy('id')->pluck('allergies')->all())->toBe(['Ninguna', 'Polen']);
    $migration->up();
    expect(DB::table('clients')->orderBy('id')->get(['has_allergies', 'allergies'])->map(fn ($r) => (array) $r)->all())
        ->toBe([['has_allergies' => 0, 'allergies' => null], ['has_allergies' => 1, 'allergies' => 'Polen']]);
});

// S15 permissions
it('without records.view: list, show, store, update never carry allergy keys and store ignores them', function (): void {
    grantRolePermissions('clients.view', 'clients.create', 'clients.update');
    $client = Client::factory()->create(['has_allergies' => true, 'allergies' => 'Penicilina']);
    $this->actingAs($user = userWithRole(Role::Assistant));

    $list = $this->getJson('/api/clients?fields[clients]=allergies,has_allergies')->assertOk();
    expect($list->json('data.0.attributes'))->not->toHaveKey('allergies')->not->toHaveKey('has_allergies');
    expect($this->getJson('/api/clients/'.$client->id.'?fields[clients]=allergies')->json('data.attributes') ?? [])
        ->not->toHaveKey('allergies');

    $created = $this->postJson('/api/clients', document('clients', clientAttributes(['name' => 'Otra Persona'])))->assertCreated();
    expect($created->json('data.attributes'))->not->toHaveKey('allergies')->not->toHaveKey('has_allergies');
    expect(Client::query()->where('name', 'Otra Persona')->sole()->only('has_allergies', 'allergies'))
        ->toBe(['has_allergies' => null, 'allergies' => null]);

    // has_allergies without allergies, and only allergies, are both ignored on update
    $this->patchJson('/api/clients/'.$client->id, document('clients', clientAttributes(['has_allergies' => true, 'allergies' => '']), $client->id))->assertOk();
    $this->patchJson('/api/clients/'.$client->id, document('clients', ['name' => 'Lucía Fernández Ortiz', 'sex' => 'female', 'phone' => '5512345678', 'allergies' => 'X'], $client->id))->assertOk();
    expect($client->fresh()->only('has_allergies', 'allergies'))->toBe(['has_allergies' => true, 'allergies' => 'Penicilina']);
});

it('with records.view: has_allergies 1 (int) without text is not stored as yes-without-what', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes(['has_allergies' => 1, 'allergies' => null])))
        ->assertJsonApiValidationErrors(['allergies' => 'Escribe a qué tiene alergia.']);
});

it('with records.view: "no" clears the text; blank text with yes is rejected', function (): void {
    $this->actingAs(userWithRole(Role::Administrator));
    $r = $this->postJson('/api/clients', document('clients', clientAttributes(['has_allergies' => false, 'allergies' => 'Penicilina'])))->assertCreated();
    expect($r->json('data.attributes.allergies'))->toBeNull();
    $this->postJson('/api/clients', document('clients', clientAttributes(['name' => 'Otra Mas', 'allergies' => '   '])))
        ->assertJsonApiValidationErrors(['allergies' => 'Escribe a qué tiene alergia.']);
});

// S13 uniqueness
it('name uniqueness ignores accents, case and spaces; own name allowed when correcting; another client name refused', function (): void {
    $this->actingAs(userWithRole(Role::Administrator));
    $lucia = Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);
    $other = Client::factory()->create(['name' => 'Ana López']);

    $this->postJson('/api/clients', document('clients', clientAttributes(['name' => '  lucia   FERNANDEZ ortiz '])))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un paciente con ese nombre.']);
    $this->patchJson('/api/clients/'.$lucia->id, document('clients', clientAttributes(['name' => 'LUCÍA fernández ortiz']), $lucia->id))->assertOk();
    $this->patchJson('/api/clients/'.$lucia->id, document('clients', clientAttributes(['name' => 'ana lopez']), $lucia->id))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un paciente con ese nombre.']);
    $r = $this->postJson('/api/clients', document('clients', clientAttributes(['name' => 'Ana'])));
    expect(collect($r->json('errors'))->pluck('detail')->all())->toBe(['Escribe nombre y apellido.']);
});

// S13 required/blank/other
it('sex required; marital other; blank optional to null; whitespace-only to null', function (): void {
    $this->actingAs(userWithRole(Role::Administrator));
    $this->postJson('/api/clients', document('clients', ['name' => 'Sin Sexo', 'phone' => '5511112222']))
        ->assertJsonApiValidationErrors(['sex' => 'Elige mujer u hombre.']);
    $this->postJson('/api/clients', document('clients', ['name' => 'Sexo Raro', 'sex' => 'other', 'phone' => '5511112222']))
        ->assertJsonApiValidationErrors(['sex' => 'Elige mujer u hombre.']);
    $r = $this->postJson('/api/clients', document('clients', [
        'name' => 'Otra Vez', 'sex' => 'male', 'phone' => '5511112222', 'marital_status' => 'other',
        'email' => '  ', 'occupation' => '   ', 'birth_date' => '', 'religion' => null,
    ]))->assertCreated();
    expect($r->json('data.attributes'))->toMatchArray(['marital_status' => 'other', 'email' => null, 'occupation' => null, 'birth_date' => null, 'religion' => null]);
    $this->postJson('/api/clients', document('clients', ['name' => 'Mail Malo', 'sex' => 'male', 'phone' => '5511112222', 'email' => 'ana@']))
        ->assertJsonApiValidationErrors(['email' => 'Revisa el correo, parece incompleto.']);
    $this->postJson('/api/clients', document('clients', ['name' => 'Fecha Futura', 'sex' => 'male', 'phone' => '5511112222', 'birth_date' => '2999-01-01']))
        ->assertJsonApiValidationErrors(['birth_date' => 'La fecha no puede ser futura.']);
});

// Fixture: frontend/src/test/captured-client-documents.json matches today's backend (show + invalid)
it('the captured fixture show/invalid documents match the backend', function (): void {
    Carbon::setTestNow('2026-12-23 10:00:00');
    $fixture = json_decode((string) file_get_contents(base_path('../frontend/src/test/captured-client-documents.json')), true);
    $this->actingAs(userWithRole(Role::Administrator));
    $attrs = $fixture['show']['data']['attributes'];
    $created = $this->postJson('/api/clients', document('clients', collect($attrs)->except(['age', 'registered_on', 'visits_count', 'last_visit_on', 'specialist'])->all()))->assertCreated();
    $show = $this->getJson('/api/clients/'.$created->json('data.id'))->json('data.attributes');
    expect($show)->toBe($attrs);
    expect(array_keys($fixture['list']['data'][0]['attributes']))->toBe(array_keys($show));

    $invalid = $this->postJson('/api/clients', document('clients', [
        'name' => 'Ana', 'sex' => 'x', 'phone' => '123', 'email' => 'ana@', 'birth_date' => '2999-01-01',
        'marital_status' => 'widowed', 'has_allergies' => true, 'allergies' => '',
    ]))->json();
    expect($invalid)->toBe($fixture['invalid']);
});
