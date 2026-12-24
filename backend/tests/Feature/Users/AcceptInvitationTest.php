<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
    $this->invited = User::factory()->create(['email' => 'paola@belleclinique.test', 'password' => null]);
    $this->token = Password::broker('invitations')->createToken($this->invited);
});

function acceptInvitation(array $overrides = []): array
{
    return array_merge([
        'email' => 'paola@belleclinique.test',
        'token' => test()->token,
        'password' => 'mi-contraseña-segura',
        'password_confirmation' => 'mi-contraseña-segura',
    ], $overrides);
}

it('lets the invited person create their password and then log in', function (): void {
    $this->postJson('/api/invitations/accept', document('invitations', acceptInvitation()))->assertNoContent();

    $user = $this->invited->fresh();
    expect(Hash::check('mi-contraseña-segura', (string) $user?->password))->toBeTrue()
        ->and(Password::broker('invitations')->tokenExists($this->invited, $this->token))->toBeFalse();
    $this->assertGuest();

    $this->postJson('/api/login', document('sessions', ['email' => 'paola@belleclinique.test', 'password' => 'mi-contraseña-segura']))
        ->assertOk();
});

it('refuses a link that no longer works', function (Closure $arrange): void {
    $input = $arrange->call(test());

    $this->postJson('/api/invitations/accept', document('invitations', $input))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['token' => 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.']);
})->with([
    'wrong token' => [fn (): array => acceptInvitation(['token' => 'not-the-token'])],
    'expired after 7 days' => [function (): array {
        $this->travel(7)->days();
        $this->travel(1)->minutes();

        return acceptInvitation();
    }],
    'already used' => [function (): array {
        $this->postJson('/api/invitations/accept', document('invitations', acceptInvitation()))->assertNoContent();

        return acceptInvitation(['password' => 'otra-contraseña', 'password_confirmation' => 'otra-contraseña']);
    }],
    'unknown email' => [fn (): array => acceptInvitation(['email' => 'nadie@belleclinique.test'])],
]);

it('does not turn an invitation link into a password reset for an account that has a password', function (): void {
    $member = User::factory()->create(['email' => 'claudia@belleclinique.test']);
    $token = Password::broker('invitations')->createToken($member);

    $this->postJson('/api/invitations/accept', document('invitations', acceptInvitation(['email' => 'claudia@belleclinique.test', 'token' => $token])))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['token' => 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.']);

    expect(Hash::check('password', (string) $member->fresh()?->password))->toBeTrue();
});

it('explains what the new password needs', function (array $input, string $message): void {
    $this->postJson('/api/invitations/accept', document('invitations', acceptInvitation($input)))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['password' => $message]);

    expect($this->invited->fresh()?->password)->toBeNull();
})->with([
    'empty' => [['password' => '', 'password_confirmation' => ''], 'Usa al menos 8 caracteres.'],
    'too short' => [['password' => 'corta12', 'password_confirmation' => 'corta12'], 'Usa al menos 8 caracteres.'],
    'confirmation differs' => [['password_confirmation' => 'otra-cosa-distinta'], 'Las contraseñas no coinciden.'],
]);
