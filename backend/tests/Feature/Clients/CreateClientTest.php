<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

it('registers a client with the personal data of the clinical history', function (): void {
    Carbon::setTestNow('2026-12-23 10:00:00');

    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes()));

    $client = Client::query()->sole();
    $response->assertCreated()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'clients',
                'id' => (string) $client->id,
                'attributes' => [
                    ...clientAttributes(),
                    'age' => 36,
                    'registered_on' => '2026-12-23',
                    'visits_count' => 0,
                    'last_visit_on' => null,
                    'clinical_history_status' => null,
                    'photos_consent_signed' => false,
                    'specialist' => null,
                ],
                'links' => ['self' => url('/api/clients/'.$client->id)],
            ],
            'links' => ['self' => url('/api/clients')],
        ]);
});

it('lets an assistant register clients only when their role can create them', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)->postJson('/api/clients', document('clients', clientAttributes()))->assertForbidden();
    expect(Client::query()->count())->toBe(0);

    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.create');

    $this->actingAs($assistant->fresh())->postJson('/api/clients', document('clients', clientAttributes()))->assertCreated();
});

it('needs only the name, the sex and the phone; the rest can be filled in at the visit', function (): void {
    $response = $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', ['name' => 'Mariana Ruiz Soto', 'sex' => 'female', 'phone' => '5511112222']))
        ->assertCreated();

    expect($response->json('data.attributes'))->toMatchArray([
        'name' => 'Mariana Ruiz Soto', 'sex' => 'female', 'phone' => '5511112222',
        'birth_date' => null, 'marital_status' => null, 'occupation' => null, 'language' => null,
        'religion' => null, 'address' => null, 'has_allergies' => null, 'allergies' => null, 'email' => null, 'age' => null,
    ]);
});

it('treats blank optional fields as not filled in', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes([
            'birth_date' => '', 'marital_status' => '', 'occupation' => '  ', 'email' => '', 'has_allergies' => null, 'allergies' => '',
        ])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.birth_date', null)
        ->assertJsonPath('data.attributes.marital_status', null)
        ->assertJsonPath('data.attributes.occupation', null)
        ->assertJsonPath('data.attributes.email', null)
        ->assertJsonPath('data.attributes.has_allergies', null)
        ->assertJsonPath('data.attributes.allergies', null);
});

it('says what is wrong with each field, as the design says it', function (array $overrides, string $field, string $message): void {
    Carbon::setTestNow('2026-12-23 10:00:00');

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes($overrides)))
        ->assertJsonApiValidationErrors([$field => $message]);

    expect(Client::query()->count())->toBe(0);
})->with([
    'no name' => [['name' => ''], 'name', 'Escribe nombre y apellido.'],
    'one word name' => [['name' => 'Lucía'], 'name', 'Escribe nombre y apellido.'],
    'no sex' => [['sex' => ''], 'sex', 'Elige mujer u hombre.'],
    'unknown sex' => [['sex' => 'other'], 'sex', 'Elige mujer u hombre.'],
    'no phone' => [['phone' => ''], 'phone', 'El teléfono debe tener 10 dígitos.'],
    'short phone' => [['phone' => '551234567'], 'phone', 'El teléfono debe tener 10 dígitos.'],
    'invalid email' => [['email' => 'lucia@'], 'email', 'Revisa el correo, parece incompleto.'],
    'future birth date' => [['birth_date' => '2027-01-01'], 'birth_date', 'La fecha no puede ser futura.'],
    'invalid birth date' => [['birth_date' => '1990-02-31'], 'birth_date', 'Escribe una fecha válida.'],
    'unknown marital status' => [['marital_status' => 'widowed'], 'marital_status', 'Elige soltero, casado u otro.'],
    'allergic to nothing written' => [['has_allergies' => true, 'allergies' => ' '], 'allergies', 'Escribe a qué tiene alergia.'],
]);

it('takes «otro» as marital status', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes(['marital_status' => 'other'])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.marital_status', 'other');
});

it('refuses a second client with the same name, ignoring accents, capitals and spaces', function (): void {
    Client::factory()->create(['name' => 'Lucía Fernández Ortiz']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes(['name' => '  lucia  FERNANDEZ ortiz '])))
        ->assertJsonApiValidationErrors(['name' => 'Ya hay un paciente con ese nombre.']);

    expect(Client::query()->count())->toBe(1);
});

it('forgets the allergy text when the answer is no', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes(['has_allergies' => false, 'allergies' => 'Penicilina'])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.has_allergies', false)
        ->assertJsonPath('data.attributes.allergies', null);
});

it('keeps the allergies away from people who cannot see the clinical records', function (): void {
    $assistant = userWithRole(Role::Assistant);
    app(RolePermissionService::class)
        ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), 'clients.create');

    $response = $this->actingAs($assistant->fresh())
        ->postJson('/api/clients', document('clients', clientAttributes(['has_allergies' => true, 'allergies' => 'Penicilina'])))
        ->assertCreated();

    expect($response->json('data.attributes'))->not->toHaveKey('has_allergies')->not->toHaveKey('allergies');
    expect(Client::query()->sole()->only('has_allergies', 'allergies'))->toBe(['has_allergies' => null, 'allergies' => null]);
    $this->actingAs($assistant->fresh())->getJson('/api/clients')->assertJsonMissingPath('data.0.attributes.allergies');
});

it('tidies what was typed: trims spaces, keeps only the digits of the phone and lowercases the email', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes([
            'name' => '  Lucía   Fernández Ortiz ',
            'phone' => '55 1234-5678',
            'email' => ' Lucia@Example.com ',
            'allergies' => ' Penicilina ',
        ])))
        ->assertCreated();

    expect(Client::query()->sole()->only('name', 'phone', 'email', 'allergies'))->toBe([
        'name' => 'Lucía Fernández Ortiz',
        'phone' => '5512345678',
        'email' => 'lucia@example.com',
        'allergies' => 'Penicilina',
    ]);
});

it('dates the registration, the birth date check and the age by the clinic clock, not UTC', function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    Carbon::setTestNow(Carbon::parse('2026-12-23 20:00:00', 'America/Mexico_City'));
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)
        ->postJson('/api/clients', document('clients', clientAttributes(['birth_date' => '2026-12-24'])))
        ->assertJsonApiValidationErrors(['birth_date' => 'La fecha no puede ser futura.']);

    $this->actingAs($admin)
        ->postJson('/api/clients', document('clients', clientAttributes(['birth_date' => '1990-12-24'])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.registered_on', '2026-12-23')
        ->assertJsonPath('data.attributes.age', 35);
});

it('keeps the allergy when the yes comes as 1 instead of true', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes(['has_allergies' => 1, 'allergies' => 'Penicilina'])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.has_allergies', true)
        ->assertJsonPath('data.attributes.allergies', 'Penicilina');
});
