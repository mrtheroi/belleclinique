<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

it('reads the attributes of a JSON:API request document', function (): void {
    Notification::fake();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/users', document('users', ['name' => 'Sofía Herrera', 'email' => 'sofia@belleclinique.test', 'role' => 'Asistente']))
        ->assertCreated();

    $this->assertDatabaseHas('users', ['email' => 'sofia@belleclinique.test']);
});

it('rejects a body that is not a document of the expected type', function (array $body): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/users', $body)
        ->assertUnprocessable()
        ->assertExactJson(['errors' => [
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'El documento debe ser de tipo «users».', 'source' => ['pointer' => '/data/type']],
        ]]);

    $this->assertDatabaseMissing('users', ['email' => 'sofia@belleclinique.test']);
})->with([
    'plain body' => [['name' => 'Sofía Herrera', 'email' => 'sofia@belleclinique.test', 'role' => 'Asistente']],
    'other type' => [document('roles', ['name' => 'Sofía Herrera', 'email' => 'sofia@belleclinique.test', 'role' => 'Asistente'])],
]);

it('requires the document id to match the user being changed', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs(userWithRole(Role::Administrator))
        ->patchJson('/api/users/'.$assistant->id, document('users', ['is_active' => false], $assistant->id + 1000))
        ->assertUnprocessable()
        ->assertExactJson(['errors' => [
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'El id del documento debe ser «'.$assistant->id.'».', 'source' => ['pointer' => '/data/id']],
        ]]);

    expect($assistant->fresh()?->is_active)->toBeTrue();
});

it('logs in with a sessions document', function (): void {
    $user = User::factory()->create(['email' => 'ana@belleclinique.test']);

    $this->withHeader('Origin', 'http://localhost')
        ->postJson('/api/login', document('sessions', ['email' => 'ana@belleclinique.test', 'password' => 'password']))
        ->assertOk();

    $this->assertAuthenticatedAs($user);
});

it('accepts an invitation with an invitations document', function (): void {
    $invited = userWithRole(Role::Assistant, ['email' => 'paola@belleclinique.test', 'password' => null]);
    $token = Password::broker('invitations')->createToken($invited);

    $this->postJson('/api/invitations/accept', document('invitations', [
        'email' => 'paola@belleclinique.test',
        'token' => $token,
        'password' => 'mi-contraseña-segura',
        'password_confirmation' => 'mi-contraseña-segura',
    ]))->assertNoContent();

    expect($invited->fresh()?->password)->not->toBeNull();
});

it('reads a body sent with the JSON:API media type, as the browser sends it', function (): void {
    $user = User::factory()->create(['email' => 'ana@belleclinique.test']);

    $this->call('POST', '/api/login', server: [
        'CONTENT_TYPE' => 'application/vnd.api+json',
        'HTTP_ACCEPT' => 'application/vnd.api+json',
        'HTTP_ORIGIN' => 'http://localhost',
    ], content: json_encode(document('sessions', ['email' => 'ana@belleclinique.test', 'password' => 'password']), JSON_THROW_ON_ERROR))
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json');

    $this->assertAuthenticatedAs($user);
});

it('takes attributes only from the document, never from the query string', function (): void {
    Notification::fake();

    $this->actingAs(userWithRole(Role::Administrator))
        ->postJson('/api/users?role=Administración', document('users', ['name' => 'Ana López', 'email' => 'ana@belleclinique.test']))
        ->assertJsonApiValidationErrors(['role' => 'Elige un rol.']);

    expect(User::query()->where('email', 'ana@belleclinique.test')->exists())->toBeFalse();
});
