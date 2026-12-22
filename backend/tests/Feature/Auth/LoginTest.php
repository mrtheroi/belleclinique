<?php

declare(strict_types=1);

use App\Models\User;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
});

it('logs in a user with valid credentials and returns the user', function (): void {
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $response = $this->postJson('/api/login', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'password',
    ]);

    $response->assertOk()
        ->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => 'admin@bellaclinique.test',
        ]]);
    $this->assertAuthenticatedAs($user);
});

it('rejects invalid credentials with a validation error', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $response = $this->postJson('/api/login', [
        'email' => 'admin@bellaclinique.test',
        'password' => 'wrong-password',
    ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors(['email' => 'These credentials do not match our records.']);
    $this->assertGuest();
});

it('rejects a deactivated user even with valid credentials', function (): void {
    User::factory()->inactive()->create(['email' => 'assistant@bellaclinique.test']);

    $response = $this->postJson('/api/login', [
        'email' => 'assistant@bellaclinique.test',
        'password' => 'password',
    ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors(['email' => 'These credentials do not match our records.']);
    $this->assertGuest();
});
