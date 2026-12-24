<?php

declare(strict_types=1);

use App\Models\User;

it('logs out the authenticated user', function (): void {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->withHeader('Origin', 'http://localhost')
        ->postJson('/api/logout')
        ->assertNoContent();

    $this->assertGuest('web');
});

it('rejects logout from an unauthenticated request', function (): void {
    $this->postJson('/api/logout')->assertUnauthorized();
});

it('rotates the session id and csrf token and ends access after logout', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);
    $this->withHeader('Origin', 'http://localhost')
        ->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertOk();
    $sessionId = app('session.store')->getId();
    $token = app('session.store')->token();

    $this->postJson('/api/logout')->assertNoContent();

    expect(app('session.store')->getId())->not->toBe($sessionId)
        ->and(app('session.store')->token())->not->toBe($token);

    app('auth')->forgetGuards();
    $this->getJson('/api/me')->assertUnauthorized();
});
