<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClientNote;
use App\Models\User;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

it('saves an evolution note with its author and the clinic date', function (): void {
    Carbon::setTestNow('2026-12-23 03:00:00');
    $client = Client::factory()->create();
    $author = userWithRole(Role::Administrator, ['name' => 'Adriana Belmonte']);

    $response = $this->actingAs($author)->postJson(
        "/api/clients/{$client->id}/notes",
        document('client-notes', ['body' => 'Piel hidratada y sin irritación.']),
    );

    $note = ClientNote::query()->sole();
    $response->assertCreated()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'client-notes',
                'id' => (string) $note->id,
                'attributes' => [
                    'body' => 'Piel hidratada y sin irritación.',
                    'author_name' => 'Adriana Belmonte',
                    'written_on' => '2026-12-22',
                ],
            ],
            'links' => ['self' => url("/api/clients/{$client->id}/notes")],
        ]);
    expect($note->client_id)->toBe($client->id)->and($note->author_id)->toBe($author->id);
});

it('lists the notes of a client, newest first', function (): void {
    $client = Client::factory()->create();
    $author = userWithRole(Role::Administrator, ['name' => 'Paola Ríos']);
    $older = ClientNote::factory()->for($client)->for($author, 'author')->create(['body' => 'Primera', 'created_at' => '2026-11-24 18:00:00']);
    $newer = ClientNote::factory()->for($client)->for($author, 'author')->create(['body' => 'Segunda', 'created_at' => '2026-12-22 18:00:00']);
    ClientNote::factory()->create(['body' => 'De otro paciente']);

    $this->actingAs($author)->getJson("/api/clients/{$client->id}/notes")
        ->assertOk()
        ->assertExactJson([
            'data' => [
                ['type' => 'client-notes', 'id' => (string) $newer->id, 'attributes' => ['body' => 'Segunda', 'author_name' => 'Paola Ríos', 'written_on' => '2026-12-22']],
                ['type' => 'client-notes', 'id' => (string) $older->id, 'attributes' => ['body' => 'Primera', 'author_name' => 'Paola Ríos', 'written_on' => '2026-11-24']],
            ],
            'links' => ['self' => url("/api/clients/{$client->id}/notes")],
        ]);
});

it('asks for the text of the note', function (mixed $body): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/clients/{$client->id}/notes", document('client-notes', ['body' => $body]))
        ->assertJsonApiValidationErrors(['body' => 'Escribe la nota.']);

    expect(ClientNote::query()->count())->toBe(0);
})->with(['empty' => '', 'only spaces' => '   ', 'too long' => str_repeat('a', 5001)]);

it('lets an assistant see notes only with records.view and write them only with records.create', function (): void {
    $client = Client::factory()->create();
    $assistant = userWithRole(Role::Assistant);
    $assistantRole = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $note = fn () => document('client-notes', ['body' => 'Sin irritación.']);

    $this->actingAs($assistant)->getJson("/api/clients/{$client->id}/notes")->assertForbidden();
    $this->actingAs($assistant)->postJson("/api/clients/{$client->id}/notes", $note())->assertForbidden();

    app(RolePermissionService::class)->grant($assistantRole, 'records.view');
    $this->actingAs($assistant->fresh())->getJson("/api/clients/{$client->id}/notes")->assertOk();
    $this->actingAs($assistant->fresh())->postJson("/api/clients/{$client->id}/notes", $note())->assertForbidden();
    expect(ClientNote::query()->count())->toBe(0);

    app(RolePermissionService::class)->grant($assistantRole, 'records.create');
    $this->actingAs($assistant->fresh())->postJson("/api/clients/{$client->id}/notes", $note())->assertCreated();
});

it('answers 404 for the notes of a client that does not exist', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/999/notes')->assertNotFound();
});

it('ignores the author and client sent in the document', function (): void {
    $client = Client::factory()->create();
    $other = Client::factory()->create();
    $me = userWithRole(Role::Administrator);
    $victim = User::factory()->create();

    $this->actingAs($me)->postJson("/api/clients/{$client->id}/notes", document('client-notes', [
        'body' => 'Hola', 'author_id' => $victim->id, 'client_id' => $other->id,
    ]))->assertCreated();

    $note = ClientNote::query()->sole();
    expect($note->author_id)->toBe($me->id)->and($note->client_id)->toBe($client->id);
});

it('keeps the notes away from guests and inactive users', function (): void {
    $client = Client::factory()->create();
    $inactive = User::factory()->inactive()->create();
    $inactive->assignRole(Role::Administrator->value);

    $this->getJson("/api/clients/{$client->id}/notes")->assertUnauthorized();
    $this->postJson("/api/clients/{$client->id}/notes", document('client-notes', ['body' => 'x']))->assertUnauthorized();
    $this->actingAs($inactive)->postJson("/api/clients/{$client->id}/notes", document('client-notes', ['body' => 'x']))->assertUnauthorized();
    expect(ClientNote::query()->count())->toBe(0);
});

it('never shows the notes of another client', function (): void {
    $a = Client::factory()->create();
    $b = Client::factory()->create();
    ClientNote::factory()->for($a)->create(['body' => 'secreto de A']);

    $this->actingAs(userWithRole(Role::Administrator))->getJson("/api/clients/{$b->id}/notes")
        ->assertOk()->assertExactJson(['data' => [], 'links' => ['self' => url("/api/clients/{$b->id}/notes")]]);
});

it('rejects a document of another type', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson("/api/clients/{$client->id}/notes", document('notes', ['body' => 'x']))->assertUnprocessable();
    expect(ClientNote::query()->count())->toBe(0);
});
