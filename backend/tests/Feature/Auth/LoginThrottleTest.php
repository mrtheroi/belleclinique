<?php

declare(strict_types=1);

use App\Models\User;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
    User::factory()->create(['email' => 'admin@bellaclinique.test']);
});

function failLogin(mixed $test, string $email = 'admin@bellaclinique.test'): void
{
    $test->postJson('/api/login', document('sessions', ['email' => $email, 'password' => 'wrong-password']))
        ->assertUnprocessable();
}

it('blocks login after three failed attempts, even with the right password', function (): void {
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertTooManyRequests();

    $this->assertGuest();
});

it('resets the failed attempts after a successful login', function (): void {
    failLogin($this);
    failLogin($this);
    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))->assertOk();
    $this->postJson('/api/logout')->assertNoContent();
    app('auth')->forgetGuards();

    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))->assertOk();
});

it('counts attempts per email, so other accounts are not blocked', function (): void {
    User::factory()->create(['email' => 'assistant@bellaclinique.test']);
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->postJson('/api/login', document('sessions', ['email' => 'assistant@bellaclinique.test', 'password' => 'password']))->assertOk();
});

it('lets the user try again once the lockout minute has passed', function (): void {
    failLogin($this);
    failLogin($this);
    failLogin($this);

    $this->travel(61)->seconds();

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))->assertOk();
});

it('keeps the lock for a full minute counted from the third failure', function (): void {
    failLogin($this);
    $this->travel(50)->seconds();
    failLogin($this);
    failLogin($this);
    $this->travel(11)->seconds();

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertTooManyRequests();
});

it('does not extend the lock with attempts made while locked', function (): void {
    failLogin($this);
    failLogin($this);
    failLogin($this);
    $this->travel(30)->seconds();
    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertTooManyRequests();
    $this->travel(31)->seconds();

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))->assertOk();
});

it('counts attempts regardless of email casing and surrounding spaces', function (): void {
    failLogin($this, 'ADMIN@bellaclinique.test');
    failLogin($this, ' Admin@BellaClinique.test ');
    failLogin($this, 'admin@bellaclinique.test');

    $this->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertTooManyRequests();
});

it('counts attempts of a deactivated user', function (): void {
    User::factory()->inactive()->create(['email' => 'off@bellaclinique.test']);
    $attempt = fn () => $this->postJson('/api/login', document('sessions', ['email' => 'off@bellaclinique.test', 'password' => 'password']));

    $attempt()->assertUnprocessable();
    $attempt()->assertUnprocessable();
    $attempt()->assertUnprocessable();
    $attempt()->assertTooManyRequests();
});

it('does not block the same account from another IP', function (): void {
    foreach (range(1, 3) as $ignored) {
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.9'])
            ->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'wrong-password']))
            ->assertUnprocessable();
    }

    $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.1'])
        ->postJson('/api/login', document('sessions', ['email' => 'admin@bellaclinique.test', 'password' => 'password']))
        ->assertOk();
});
