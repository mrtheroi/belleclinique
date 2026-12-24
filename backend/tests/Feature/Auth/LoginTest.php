<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Support\Carbon;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
});

it('logs in a user with valid credentials and returns the user', function (): void {
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $response = $this->postJson('/api/login', document('sessions', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'password',
    ]));

    $response->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'users',
                'id' => (string) $user->id,
                'attributes' => ['name' => $user->name, 'email' => 'admin@bellaclinique.test', 'permissions' => []],
                'links' => ['self' => url('/api/users/'.$user->id)],
            ],
            'links' => ['self' => url('/api/login')],
        ]);
    $this->assertAuthenticatedAs($user);
});

it('records when the user last logged in', function (): void {
    Carbon::setTestNow('2026-12-23 10:30:00');
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $this->postJson('/api/login', document('sessions', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'password',
    ]))->assertOk();

    expect($user->fresh()?->last_login_at?->toDateTimeString())->toBe('2026-12-23 10:30:00');
});

it('rejects an invited user who has not created a password yet', function (): void {
    User::factory()->create(['email' => 'invited@bellaclinique.test', 'password' => null]);

    $this->postJson('/api/login', document('sessions', [
        'email' => 'invited@bellaclinique.test',
        'password' => '',
    ]))->assertUnprocessable();
    $this->postJson('/api/login', document('sessions', [
        'email' => 'invited@bellaclinique.test',
        'password' => 'anything',
    ]))->assertUnprocessable()
        ->assertJsonApiValidationErrors(['email' => 'These credentials do not match our records.']);
    $this->assertGuest();
});

it('rejects invalid credentials with a validation error', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $response = $this->postJson('/api/login', document('sessions', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'wrong-password',
    ]));

    $response->assertUnprocessable()
        ->assertJsonApiValidationErrors(['email' => 'These credentials do not match our records.']);
    $this->assertGuest();
});

it('rejects a deactivated user even with valid credentials', function (): void {
    User::factory()->inactive()->create(['email' => 'assistant@bellaclinique.test']);

    $response = $this->postJson('/api/login', document('sessions', [
        'email' => 'assistant@bellaclinique.test',
        'password' => 'password',
    ]));

    $response->assertUnprocessable()
        ->assertJsonApiValidationErrors(['email' => 'These credentials do not match our records.']);
    $this->assertGuest();
});

it('rejects an unknown email with the same generic message', function (): void {
    $this->postJson('/api/login', document('sessions', [
        'email' => 'nobody@bellaclinique.test',
        'password' => 'password',
    ]))->assertUnprocessable()
        ->assertJsonApiValidationErrors(['email' => 'These credentials do not match our records.']);

    $this->assertGuest();
});

it('regenerates the session id on login', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);
    $this->startSession();
    $before = session()->getId();

    $this->postJson('/api/login', document('sessions', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'password',
    ]))->assertOk();

    expect(app('session.store')->getId())->not->toBe($before);
});

it('never exposes the password or remember token', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $response = $this->postJson('/api/login', document('sessions', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'password',
    ]));

    $response->assertOk()
        ->assertJsonMissingPath('data.password')
        ->assertJsonMissingPath('data.remember_token');
});

it('treats the Vite dev server as a stateful SPA origin', function (): void {
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $this->withHeader('Origin', 'http://localhost:5173')
        ->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertOk();

    $this->assertAuthenticatedAs($user);
});

it('signs in whatever the capitals typed in the email', function (string $stored, string $typed): void {
    $user = User::factory()->create(['email' => $stored]);

    $this->postJson('/api/login', document('sessions', ['email' => $typed, 'password' => 'password']))->assertOk();
    $this->assertAuthenticatedAs($user);
})->with([
    'invited, stored in lowercase' => ['claudia@belleclinique.test', 'Claudia@BelleClinique.test'],
    'seeded with capitals' => ['Adriana@BelleClinique.test', 'adriana@belleclinique.test'],
]);
