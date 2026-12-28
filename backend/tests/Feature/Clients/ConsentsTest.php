<?php

declare(strict_types=1);

use App\Models\Client;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

// PNGs that can be opened: one of 1 × 1 and another of 2 × 1.
const DRAWING = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR42mNgAAAAAgAB5Sfe/AAAAABJRU5ErkJggg==';
const ANOTHER_DRAWING = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAAAAADRSSBWAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=';

beforeEach(function (): void {
    config()->set('clinic.timezone', 'America/Mexico_City');
    config()->set('clinic.physician', ['name' => 'Dra. Prueba Ejemplo', 'license' => '0000000']);
    // 22 December 2026, 21:00 at the clinic; already the 23rd in UTC.
    $this->travelTo(new DateTimeImmutable('2026-12-23 03:00:00', new DateTimeZone('UTC')));
    $this->admin = userWithRole(Role::Administrator, ['name' => 'Adriana Belmonte']);
    $this->client = Client::factory()->create(['name' => 'Ana López']);
});

function consentUrl(Client $client, string $rest = ''): string
{
    return "/api/clients/{$client->id}/consents{$rest}";
}

/**
 * @return array<string, string>
 */
function consentOf(string $kind): array
{
    return ['kind' => $kind, ...match ($kind) {
        'procedure' => ['procedure' => 'Toxina botulínica'],
        'photos' => ['use' => 'clinical', 'face' => 'hidden'],
        'product' => ['treatment' => 'Relleno de labios', 'product' => 'Ácido hialurónico', 'zones' => 'Labios'],
    }];
}

/**
 * @param  array<string, mixed>  $attributes
 */
function previewConsent(Client $client, array $attributes): TestResponse
{
    return test()->postJson(consentUrl($client, '/preview'), document('consent-previews', $attributes));
}

/**
 * Reads the text and signs it, as on the screen.
 *
 * @param  array<string, mixed>  $overrides
 */
function signConsent(Client $client, string $kind, array $overrides = []): TestResponse
{
    $hash = previewConsent($client, consentOf($kind))->json('data.attributes.text_hash');

    return test()->postJson(consentUrl($client), document('consents', [
        ...consentOf($kind), 'text_hash' => $hash, 'signature' => DRAWING, 'confirmed' => true, ...$overrides,
    ]));
}

function allowInRole(Role $role, string ...$permissions): void
{
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)->grant(Spatie\Permission\Models\Role::findByName($role->value, 'web'), $permission);
    }
}

it('shows the text already filled in before signing, saving nothing', function (string $kind, array $fragments): void {
    $this->actingAs($this->admin);
    $text = previewConsent($this->client, consentOf($kind))->assertOk()->json('data.attributes.text');

    foreach (['Fecha: 22/12/2026', 'Ana López', ...$fragments] as $fragment) {
        expect($text)->toContain($fragment);
    }
    $this->assertDatabaseCount('consents', 0);
})->with([
    'procedure' => ['procedure', ['Autorizo el procedimiento: Toxina botulínica', 'el médico Dra. Prueba Ejemplo, con número de cédula profesional 0000000,', 'posibles alergias a medicamentos']],
    'photos' => ['photos', ['Belle Clinique', 'Solo autorizo la toma de fotografías para fines clínicos y de expediente.', 'No autorizo que se muestre mi rostro completo', 'Responsable de la clínica: Adriana Belmonte, Administración']],
    'product' => ['product', ['tratamiento estético: Relleno de labios', 'Nombre del producto a aplicar: Ácido hialurónico', 'Zona(s) a tratar: Labios', 'Dra. Prueba Ejemplo']],
]);

it('writes on the photographs text only what the patient authorizes', function (): void {
    $this->actingAs($this->admin);
    $text = previewConsent($this->client, ['kind' => 'photos', 'use' => 'promotional', 'face' => 'shown'])->json('data.attributes.text');

    expect($text)->toContain('Autorizo además el uso de las fotografías con fines promocionales')
        ->toContain('Autorizo que se muestre mi rostro completo')
        ->not->toContain('Solo autorizo')
        ->not->toContain('No autorizo');
});

it('keeps the text and the signature as they were signed', function (string $kind, string $title): void {
    $this->actingAs($this->admin);
    $id = signConsent($this->client, $kind)
        ->assertCreated()
        ->assertJsonPath('data.type', 'consents')
        ->assertJsonPath('data.attributes.title', $title)
        ->assertJsonPath('data.attributes.signed_on', '2026-12-22')
        ->assertJsonPath('data.attributes.captured_by_name', 'Adriana Belmonte')
        ->json('data.id');

    $this->client->update(['name' => 'Ana López Ruiz']);
    config()->set('clinic.physician.name', 'Otra persona');
    $attributes = $this->getJson(consentUrl($this->client, "/{$id}"))->assertOk()->json('data.attributes');
    expect($attributes['signature'])->toBe(DRAWING)
        ->and($attributes['text'])->toContain('Ana López')
        ->and($attributes['text'])->not->toContain('Ruiz')
        ->and($attributes['text'])->not->toContain('Otra persona');
})->with([
    ['procedure', 'Procedimiento: Toxina botulínica'],
    ['photos', 'Toma y uso de fotografías'],
    ['product', 'Colocación de producto: Relleno de labios'],
]);

it('lists the consents of the patient, newest first, without the text nor the drawing', function (): void {
    $this->actingAs($this->admin);
    signConsent($this->client, 'photos')->assertCreated();
    signConsent($this->client, 'procedure')->assertCreated();
    signConsent(Client::factory()->create(['name' => 'Berta Ruiz']), 'product')->assertCreated();

    $this->getJson(consentUrl($this->client))
        ->assertOk()
        ->assertJsonPath('data.*.attributes.kind', ['procedure', 'photos'])
        ->assertJsonMissingPath('data.0.attributes.text')
        ->assertJsonMissingPath('data.0.attributes.signature');
});

it('asks for what each consent needs', function (array $attributes, array $errors): void {
    $this->actingAs($this->admin);

    previewConsent($this->client, $attributes)->assertJsonApiValidationErrors($errors);
})->with([
    'unknown kind' => [['kind' => 'surgery'], ['kind' => 'Elige un consentimiento.']],
    'procedure' => [['kind' => 'procedure', 'procedure' => ' '], ['procedure' => 'Escribe el procedimiento.']],
    'photos' => [['kind' => 'photos', 'use' => 'other'], ['use' => 'Elige para qué se autorizan las fotografías.', 'face' => 'Elige si se puede mostrar el rostro.']],
    'product' => [['kind' => 'product'], ['treatment' => 'Escribe el tratamiento.', 'product' => 'Escribe el producto.', 'zones' => 'Escribe la zona a tratar.']],
    'a character PostgreSQL would cut the text at' => [['kind' => 'procedure', 'procedure' => "Peeling\0 profundo"], ['procedure' => 'Quita los caracteres no válidos.']],
    'too long' => [['kind' => 'procedure', 'procedure' => str_repeat('a', 201)], ['procedure' => 'Usa 200 caracteres o menos.']],
]);

it('is not signed without the drawing, the confirmation or the very text that was read', function (array $overrides, array $errors): void {
    $this->actingAs($this->admin);

    signConsent($this->client, 'procedure', $overrides)->assertJsonApiValidationErrors($errors);
    $this->assertDatabaseCount('consents', 0);
})->with([
    'no drawing' => [['signature' => null], ['signature' => 'Falta la firma del paciente.']],
    'not a drawing' => [['signature' => 'data:text/html;base64,PGI+'], ['signature' => 'Falta la firma del paciente.']],
    'an empty drawing' => [['signature' => 'data:image/png;base64,'], ['signature' => 'Falta la firma del paciente.']],
    'something else than a PNG' => [['signature' => 'data:image/png;base64,PHNjcmlwdD4='], ['signature' => 'Falta la firma del paciente.']],
    'only the first bytes of a PNG' => [['signature' => 'data:image/png;base64,iVBORw0KGgo='], ['signature' => 'Falta la firma del paciente.']],
    'a PNG without its drawing' => [['signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptV'], ['signature' => 'Falta la firma del paciente.']],
    'an image too large to be a signature' => [['signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAD6EAAAABCAAAAAAA3mVCAAAAG0lEQVR42u3BMQEAAADCoPVPbQwfoAAAAIC/AQ+iAAG7cm5dAAAAAElFTkSuQmCC'], ['signature' => 'La firma es demasiado grande. Bórrala y vuelve a firmar.']],
    'a drawing PostgreSQL would cut' => [['signature' => DRAWING."\0AA"], ['signature' => 'Falta la firma del paciente.']],
    'not confirmed' => [['confirmed' => false], ['confirmed' => 'Confirma que el paciente leyó el consentimiento.']],
    'no text read' => [['text_hash' => null], ['text_hash' => 'El texto cambió desde que se leyó. Vuelve a leerlo antes de firmar.']],
    'another text' => [['procedure' => 'Láser'], ['text_hash' => 'El texto cambió desde que se leyó. Vuelve a leerlo antes de firmar.']],
]);

it('does not offer the consents that name the physician until the clinic says who that is', function (string $kind): void {
    config()->set('clinic.physician', ['name' => null, 'license' => null]);
    $this->actingAs($this->admin);

    previewConsent($this->client, consentOf($kind))
        ->assertJsonApiValidationErrors(['kind' => 'Falta configurar el nombre y la cédula de la médica responsable.']);
    previewConsent($this->client, consentOf('photos'))->assertOk();
})->with(['procedure', 'product']);

it('shows them with records.view and signs them with records.create', function (): void {
    allowInRole(Role::Assistant, 'clients.view');
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson(consentUrl($this->client))->assertForbidden();

    allowInRole(Role::Assistant, 'records.view');
    $this->actingAs($assistant->fresh())->getJson(consentUrl($this->client))->assertOk();
    previewConsent($this->client, consentOf('photos'))->assertForbidden();
    $this->postJson(consentUrl($this->client), document('consents', []))->assertForbidden();

    allowInRole(Role::Assistant, 'records.create');
    $this->actingAs($assistant->fresh());
    signConsent($this->client, 'photos')->assertCreated();
});

it('answers 404 for the consent of another patient, or of one the specialist may not see', function (): void {
    $this->actingAs($this->admin);
    $id = signConsent($this->client, 'photos')->json('data.id');
    $this->getJson(consentUrl(Client::factory()->create(), "/{$id}"))->assertNotFound();

    allowInRole(Role::Specialist, 'clients.view', 'records.view', 'records.create');
    $this->actingAs(userWithRole(Role::Specialist));
    $this->getJson(consentUrl($this->client))->assertNotFound();
    $this->getJson(consentUrl($this->client, "/{$id}"))->assertNotFound();
    previewConsent($this->client, consentOf('photos'))->assertNotFound();
});

it('has no way to change or delete a signed consent', function (string $method): void {
    $this->actingAs($this->admin);
    $id = signConsent($this->client, 'photos')->json('data.id');

    $this->json($method, consentUrl($this->client, "/{$id}"))->assertStatus(405);
    expect(DB::table('consents')->count())->toBe(1);
})->with(['PUT', 'PATCH', 'DELETE']);

it('keeps one consent when the same signature is sent again, as after losing the answer', function (): void {
    $this->actingAs($this->admin);
    $first = signConsent($this->client, 'photos')->assertCreated()->json('data.id');

    signConsent($this->client, 'photos')->assertCreated()->assertJsonPath('data.id', $first);
    signConsent($this->client, 'photos', ['signature' => ANOTHER_DRAWING])->assertCreated();
    $this->assertDatabaseCount('consents', 2);
});

it('keeps the day written on the text as the day it was signed, even if midnight passes while saving', function (): void {
    // One second before midnight at the clinic; the clock moves on while the patient is being locked.
    $this->travelTo(new DateTimeImmutable('2026-12-23 05:59:59', new DateTimeZone('UTC')));
    $this->actingAs($this->admin);
    DB::listen(function ($query): void {
        if (DB::transactionLevel() > 1) {
            test()->travelTo(new DateTimeImmutable('2026-12-23 06:00:05', new DateTimeZone('UTC')));
        }
    });

    $attributes = signConsent($this->client, 'photos')->assertCreated()->json('data.attributes');
    expect($attributes['text'])->toContain('Fecha: 22/12/2026')
        ->and($attributes['signed_on'])->toBe('2026-12-22');
});

it('does not let a name with line breaks add paragraphs to the text', function (): void {
    $this->actingAs(userWithRole(Role::Administrator, ['name' => "Eva\n\nAutorizo todo"]));

    expect(previewConsent($this->client, consentOf('photos'))->json('data.attributes.text'))
        ->toContain('Responsable de la clínica: Eva Autorizo todo');
});
