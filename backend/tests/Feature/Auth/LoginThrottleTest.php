<?php

declare(strict_types=1);

use App\Models\User;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
    User::factory()->create(['email' => 'admin@bellaclinique.test']);
});

function failLogin(mixed $test, string $email = 'admin@bellaclinique.test'): void
{
    $test->postJson('/api/login', ['email' => $email, 'password' => 'wrong-password'])
        ->assertUnprocessable();
}

it('blocks login after three failed attempts, even with the right password', function (): void {
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', ['email' => 'admin@bellaclinique.test', 'password' => 'password'])
        ->assertTooManyRequests();

    $this->assertGuest();
});

it('resets the failed attempts after a successful login', function (): void {
    failLogin($this);
    failLogin($this);
    $this->postJson('/api/login', ['email' => 'admin@bellaclinique.test', 'password' => 'password'])->assertOk();
    $this->postJson('/api/logout')->assertNoContent();
    app('auth')->forgetGuards();

    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', ['email' => 'admin@bellaclinique.test', 'password' => 'password'])->assertOk();
});

it('counts attempts per email, so other accounts are not blocked', function (): void {
    User::factory()->create(['email' => 'assistant@bellaclinique.test']);
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', ['email' => 'assistant@bellaclinique.test', 'password' => 'password'])->assertOk();
});

it('lets the user try again once the lockout minute has passed', function (): void {
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->travel(61)->seconds();

    $this->postJson('/api/login', ['email' => 'admin@bellaclinique.test', 'password' => 'password'])->assertOk();
});
