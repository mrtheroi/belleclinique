<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

/**
 * @return array<string, string>
 */
function clientAttributes(array $overrides = []): array
{
    return [
        'name' => 'Lucía Fernández Ortiz',
        'birth_date' => '1990-05-14',
        'marital_status' => 'married',
        'occupation' => 'Contadora',
        'language' => 'Español',
        'religion' => 'Católica',
        'address' => 'Av. Juárez 120, Col. Centro',
        'allergies' => 'Penicilina',
        'phone' => '5512345678',
        'email' => 'lucia@example.com',
        ...$overrides,
    ];
}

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

it('asks for every personal field with a message the assistant understands', function (array $overrides, string $field, string $message): void {
    Carbon::setTestNow('2026-12-23 10:00:00');

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes($overrides)))
        ->assertJsonApiValidationErrors([$field => $message]);

    expect(Client::query()->count())->toBe(0);
})->with([
    'no name' => [['name' => ''], 'name', 'Escribe nombre y apellido.'],
    'one word name' => [['name' => 'Lucía'], 'name', 'Escribe nombre y apellido.'],
    'no birth date' => [['birth_date' => ''], 'birth_date', 'Escribe una fecha de nacimiento válida.'],
    'invalid birth date' => [['birth_date' => '1990-02-31'], 'birth_date', 'Escribe una fecha de nacimiento válida.'],
    'future birth date' => [['birth_date' => '2027-01-01'], 'birth_date', 'Escribe una fecha de nacimiento válida.'],
    'no marital status' => [['marital_status' => ''], 'marital_status', 'Elige soltero(a) o casado(a).'],
    'unknown marital status' => [['marital_status' => 'widowed'], 'marital_status', 'Elige soltero(a) o casado(a).'],
    'no occupation' => [['occupation' => ''], 'occupation', 'Escribe su profesión.'],
    'no language' => [['language' => ''], 'language', 'Escribe su lengua.'],
    'no religion' => [['religion' => ''], 'religion', 'Escribe su religión.'],
    'no address' => [['address' => ''], 'address', 'Escribe su domicilio.'],
    'no allergies' => [['allergies' => ''], 'allergies', 'Escribe sus alergias o «Ninguna».'],
    'no phone' => [['phone' => ''], 'phone', 'El teléfono debe tener 10 dígitos.'],
    'short phone' => [['phone' => '551234567'], 'phone', 'El teléfono debe tener 10 dígitos.'],
    'phone with letters' => [['phone' => '55123456ab'], 'phone', 'El teléfono debe tener 10 dígitos.'],
    'no email' => [['email' => ''], 'email', 'Escribe un correo válido.'],
    'invalid email' => [['email' => 'lucia@'], 'email', 'Escribe un correo válido.'],
]);

it('tidies what was typed: trims spaces, keeps only the digits of the phone and lowercases the email', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/clients', document('clients', clientAttributes([
            'name' => '  Lucía   Fernández Ortiz ',
            'phone' => '55 1234-5678',
            'email' => ' Lucia@Example.com ',
            'allergies' => ' Ninguna ',
        ])))
        ->assertCreated();

    expect(Client::query()->sole()->only('name', 'phone', 'email', 'allergies'))->toBe([
        'name' => 'Lucía Fernández Ortiz',
        'phone' => '5512345678',
        'email' => 'lucia@example.com',
        'allergies' => 'Ninguna',
    ]);
});

it('dates the registration, the birth date check and the age by the clinic clock, not UTC', function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    Carbon::setTestNow(Carbon::parse('2026-12-23 20:00:00', 'America/Mexico_City'));
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)
        ->postJson('/api/clients', document('clients', clientAttributes(['birth_date' => '2026-12-24'])))
        ->assertJsonApiValidationErrors(['birth_date' => 'Escribe una fecha de nacimiento válida.']);

    $this->actingAs($admin)
        ->postJson('/api/clients', document('clients', clientAttributes(['birth_date' => '1990-12-24'])))
        ->assertCreated()
        ->assertJsonPath('data.attributes.registered_on', '2026-12-23')
        ->assertJsonPath('data.attributes.age', 35);
});
