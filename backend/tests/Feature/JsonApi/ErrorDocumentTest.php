<?php

declare(strict_types=1);
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Models\Role;

it('answers a request without a session with a JSON:API error document', function (): void {
    $this->getJson('/api/me')
        ->assertUnauthorized()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson(['errors' => [
            ['status' => '401', 'title' => 'Unauthorized', 'detail' => 'Unauthenticated.'],
        ]]);
});

it('points each validation message to the attribute it belongs to', function (): void {
    $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator))
        ->postJson('/api/users', document('users', []))
        ->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson(['errors' => [
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'Escribe su nombre.', 'source' => ['pointer' => '/data/attributes/name']],
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'Escribe un correo válido.', 'source' => ['pointer' => '/data/attributes/email']],
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'Elige un rol.', 'source' => ['pointer' => '/data/attributes/role']],
        ]]);
});

it('points a message about a route parameter to that parameter', function (): void {
    $role = Role::findByName('Asistente', 'web');

    $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator))
        ->putJson('/api/roles/'.$role->id.'/permissions/users.view')
        ->assertUnprocessable()
        ->assertExactJson(['errors' => [
            ['status' => '422', 'title' => 'Unprocessable Content', 'detail' => 'Ese permiso no existe.', 'source' => ['parameter' => 'permission']],
        ]]);
});

it('keeps the status of every HTTP error in the document', function (string $method, string $uri, int $status, string $title, bool $asAssistant): void {
    if ($asAssistant) {
        $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Assistant));
    } else {
        $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator));
    }

    $response = $this->json($method, $uri)->assertStatus($status)->assertHeader('Content-Type', 'application/vnd.api+json');

    expect($response->json('errors'))->toHaveCount(1)
        ->and($response->json('errors.0.status'))->toBe((string) $status)
        ->and($response->json('errors.0.title'))->toBe($title)
        ->and($response->json('errors.0.detail'))->toBeString();
})->with([
    'forbidden' => ['GET', '/api/users', 403, 'Forbidden', true],
    'missing model' => ['PATCH', '/api/users/999999', 404, 'Not Found', false],
    'missing route' => ['GET', '/api/nothing-here', 404, 'Not Found', false],
    'wrong method' => ['DELETE', '/api/me', 405, 'Method Not Allowed', false],
]);

it('tells when to try again after too many attempts', function (): void {
    $user = User::factory()->create(['email' => 'ana@belleclinique.test']);
    foreach (range(1, 3) as $attempt) {
        $this->withHeader('Origin', 'http://localhost')->postJson('/api/login', document('sessions', ['email' => $user->email, 'password' => 'wrong']));
    }

    $this->withHeader('Origin', 'http://localhost')
        ->postJson('/api/login', document('sessions', ['email' => $user->email, 'password' => 'wrong']))
        ->assertStatus(429)
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertHeader('Retry-After')
        ->assertJsonPath('errors.0.status', '429')
        ->assertJsonPath('errors.0.title', 'Too Many Requests');
});

it('never shows the internal message of an unexpected error', function (): void {
    Route::middleware('api')->get('/api/test/boom', fn () => throw new RuntimeException('SQLSTATE secret details'));

    $this->getJson('/api/test/boom')
        ->assertStatus(500)
        ->assertExactJson(['errors' => [
            ['status' => '500', 'title' => 'Internal Server Error', 'detail' => 'Server Error'],
        ]]);
});

it('does not reveal internal class names when a record does not exist', function (): void {
    $response = $this->actingAs(userWithRole(App\Modules\Users\Enums\Role::Administrator))->getJson('/api/users/99999');

    $response->assertNotFound()
        ->assertExactJson(['errors' => [['status' => '404', 'title' => 'Not Found', 'detail' => 'Not Found']]]);
});
