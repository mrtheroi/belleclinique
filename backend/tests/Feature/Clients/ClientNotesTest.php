<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClientNote;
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
    ClientNote::factory()->create(['body' => 'De otro cliente']);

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
