<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

function verifiedClientAttributes(array $o = []): array
{
    return [
        'name' => 'Lucía Fernández Ortiz', 'birth_date' => '1990-05-14', 'marital_status' => 'married',
        'occupation' => 'Contadora', 'language' => 'Español', 'religion' => 'Católica',
        'address' => 'Av. Juárez 120', 'allergies' => 'Penicilina', 'phone' => '5512345678',
        'email' => 'lucia@example.com', ...$o,
    ];
}

function grantAssistantPermission(string $perm): void
{
    app(RolePermissionService::class)->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), $perm);
}

it('guests get 401 JSON:API on every clients endpoint', function (): void {
    $c = Client::factory()->create();
    foreach ([['get', '/api/clients'], ['get', '/api/clients/'.$c->id], ['post', '/api/clients']] as [$m, $u]) {
        $r = $this->withHeader('Origin', 'http://localhost')->json($m, $u, $m === 'post' ? document('clients', verifiedClientAttributes()) : []);
        $r->assertUnauthorized()->assertHeader('Content-Type', 'application/vnd.api+json');
    }
    expect(Client::query()->count())->toBe(1);
});

it('assistant: show forbidden until view granted; create forbidden with view only; works once create granted', function (): void {
    $a = userWithRole(Role::Assistant);
    $c = Client::factory()->create();
    $this->actingAs($a)->getJson('/api/clients/'.$c->id)->assertForbidden();
    $this->actingAs($a)->postJson('/api/clients', document('clients', verifiedClientAttributes()))->assertForbidden();
    grantAssistantPermission('clients.view');
    $a = $a->fresh();
    $this->actingAs($a)->getJson('/api/clients/'.$c->id)->assertOk();
    $this->actingAs($a)->postJson('/api/clients', document('clients', verifiedClientAttributes()))->assertForbidden();
    grantAssistantPermission('clients.create');
    $this->actingAs($a->fresh())->postJson('/api/clients', document('clients', verifiedClientAttributes()))->assertCreated();
});

it('forbidden create does not validate first (403 even with invalid body)', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->postJson('/api/clients', document('clients', []))->assertForbidden();
});

it('every field missing gets its own message', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', []))
        ->assertJsonApiValidationErrors([
            'name' => 'Escribe nombre y apellido.', 'birth_date' => 'Escribe una fecha de nacimiento válida.',
            'marital_status' => 'Elige soltero(a) o casado(a).', 'occupation' => 'Escribe su profesión.',
            'language' => 'Escribe su lengua.', 'religion' => 'Escribe su religión.', 'address' => 'Escribe su domicilio.',
            'allergies' => 'Escribe sus alergias o «Ninguna».', 'phone' => 'El teléfono debe tener 10 dígitos.',
            'email' => 'Escribe un correo válido.',
        ]);
});

it('whitespace-only fields are rejected as missing', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', verifiedClientAttributes(['occupation' => '   ', 'allergies' => ' '])))
        ->assertJsonApiValidationErrors(['occupation' => 'Escribe su profesión.', 'allergies' => 'Escribe sus alergias o «Ninguna».']);
});

it('invalid values each map to their message', function (string $field, mixed $value, string $msg): void {
    Carbon::setTestNow('2026-12-23 10:00:00');
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', verifiedClientAttributes([$field => $value])))
        ->assertJsonApiValidationErrors([$field => $msg]);
    expect(Client::query()->count())->toBe(0);
})->with([
    'one word name' => ['name', 'Lucía', 'Escribe nombre y apellido.'],
    'one word padded' => ['name', '  Lucía   ', 'Escribe nombre y apellido.'],
    'name array' => ['name', ['a', 'b'], 'Escribe nombre y apellido.'],
    'impossible date' => ['birth_date', '1990-02-30', 'Escribe una fecha de nacimiento válida.'],
    'future date' => ['birth_date', '2026-12-24', 'Escribe una fecha de nacimiento válida.'],
    'dmy date' => ['birth_date', '14/05/1990', 'Escribe una fecha de nacimiento válida.'],
    'divorced' => ['marital_status', 'divorced', 'Elige soltero(a) o casado(a).'],
    'spanish label' => ['marital_status', 'Casado(a)', 'Elige soltero(a) o casado(a).'],
    'nine digits' => ['phone', '551234567', 'El teléfono debe tener 10 dígitos.'],
    'eleven digits' => ['phone', '55123456789', 'El teléfono debe tener 10 dígitos.'],
    'letters' => ['phone', '55a2345678', 'El teléfono debe tener 10 dígitos.'],
    'phone int' => ['phone', 5512345678, 'El teléfono debe tener 10 dígitos.'],
    'bad email' => ['email', 'lucia@', 'Escribe un correo válido.'],
]);

it('today as birth date is accepted (age 0)', function (): void {
    Carbon::setTestNow('2026-12-23 10:00:00');
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', verifiedClientAttributes(['birth_date' => '2026-12-23'])))
        ->assertCreated()->assertJsonPath('data.attributes.age', 0);
});

it('phone separators are dropped and stored as 10 digits; email lowercased; name squished', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', verifiedClientAttributes([
        'phone' => '(55) 1234-56.78', 'email' => '  LUCIA@Example.COM ', 'name' => '  Lucía   Fernández ',
    ])))->assertCreated()
        ->assertJsonPath('data.attributes.phone', '5512345678')
        ->assertJsonPath('data.attributes.email', 'lucia@example.com')
        ->assertJsonPath('data.attributes.name', 'Lucía Fernández');
});

it('no mass assignment of id, search_name or timestamps', function (): void {
    Carbon::setTestNow('2026-12-23 10:00:00');
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', document('clients', verifiedClientAttributes([
        'id' => 999, 'search_name' => 'hacked', 'created_at' => '2000-01-01 00:00:00', 'updated_at' => '2000-01-01', 'age' => 5, 'registered_on' => '2000-01-01',
    ])))->assertCreated()->assertJsonPath('data.attributes.registered_on', '2026-12-23')->assertJsonPath('data.attributes.age', 36);
    $c = Client::query()->sole();
    expect($c->id)->not->toBe(999)->and($c->search_name)->toBe('lucia fernandez ortiz')->and($c->created_at->toDateString())->toBe('2026-12-23');
});

it('document type must be clients', function (mixed $body): void {
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients', $body)
        ->assertUnprocessable()->assertJsonPath('errors.0.source.pointer', '/data/type')->assertJsonPath('errors.0.detail', 'El documento debe ser de tipo «clients».');
    expect(Client::query()->count())->toBe(0);
})->with([
    'users type' => [['data' => ['type' => 'users', 'attributes' => verifiedClientAttributes()]]],
    'no data' => [verifiedClientAttributes()],
]);

it('query string never becomes an attribute', function (): void {
    $attrs = verifiedClientAttributes();
    unset($attrs['name']);
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/clients?name='.urlencode('Ana López'), document('clients', $attrs))
        ->assertJsonApiValidationErrors(['name' => 'Escribe nombre y apellido.']);
});

it('search across name parts and phone', function (string $search, array $expected): void {
    Client::factory()->create(['name' => 'Lucía Fernández Ortiz', 'phone' => '5512345678']);
    Client::factory()->create(['name' => 'Ana López', 'phone' => '3398765432']);
    $r = $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients?filter[search]='.urlencode($search))->assertOk();
    expect(collect($r->json('data'))->pluck('attributes.name')->all())->toBe($expected);
})->with([
    'two parts' => ['fernandez ORTIZ', ['Lucía Fernández Ortiz']],
    'accented caps' => ['LUCÍA', ['Lucía Fernández Ortiz']],
    'phone mid not prefix' => ['1234', []],
    'phone dashes' => ['55-12', ['Lucía Fernández Ortiz']],
]);

it('pagination links keep filter[search] and page[size]', function (): void {
    Client::factory()->count(3)->sequence(['name' => 'Ana Uno'], ['name' => 'Ana Dos'], ['name' => 'Ana Tres'])->create();
    $r = $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients?filter[search]=ana&page[size]=1')->assertOk();
    $next = urldecode((string) $r->json('links.next'));
    expect($next)->toContain('filter[search]=ana')->toContain('page[size]=1')->toContain('page[number]=2');
    expect(urldecode((string) $r->json('links.last')))->toContain('filter[search]=ana')->toContain('page[number]=3');
    $r2 = $this->actingAs(userWithRole(Role::Administrator))->getJson($r->json('links.next'))->assertOk();
    expect($r2->json('data.0.attributes.name'))->toBe('Ana Tres');
});

it('search longer than 100 is rejected; array search rejected', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients?filter[search]='.str_repeat('a', 101))->assertUnprocessable();
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients?filter[search][]=a')->assertUnprocessable();
});

it('age around birthdays, on the clinic clock', function (string $now, string $birth, int $age): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    Carbon::setTestNow(Carbon::parse($now, 'America/Mexico_City'));
    $c = Client::factory()->create(['birth_date' => $birth]);
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/'.$c->id)->assertJsonPath('data.attributes.age', $age);
})->with([
    'day before' => ['2026-05-13 23:59:59', '1990-05-14', 35],
    'birthday' => ['2026-05-14 00:00:00', '1990-05-14', 36],
    'leap day before' => ['2026-02-28 12:00:00', '2000-02-29', 25],
    'leap day after' => ['2026-03-01 12:00:00', '2000-02-29', 26],
]);

it('show document: media type, string id, self links, exact attribute keys', function (): void {
    $c = Client::factory()->create();
    $r = $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/'.$c->id)
        ->assertOk()->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('data.id', (string) $c->id)->assertJsonPath('links.self', url('/api/clients/'.$c->id));
    expect(array_keys($r->json('data.attributes')))->toBe(['name', 'birth_date', 'marital_status', 'occupation', 'language', 'religion', 'address', 'allergies', 'phone', 'email', 'age', 'registered_on']);
    expect($r->json('data.attributes'))->not->toHaveKey('search_name');
});

it('404 hides internals', function (): void {
    $r = $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/999')->assertNotFound()
        ->assertHeader('Content-Type', 'application/vnd.api+json');
    expect($r->getContent())->not->toContain('App\\\\Models')->not->toContain('Client]')->not->toContain('trace');
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/abc')->assertNotFound();
});

it('list without view permission is 403 even with search', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/clients?filter[search]=a')->assertForbidden();
});
