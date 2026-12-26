<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Notifications\UserInvitation;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

beforeEach(function (): void {
    Notification::fake();
    config()->set('clinic.frontend_url', 'https://app.belleclinique.test');
    $this->admin = User::factory()->create(['name' => 'Adriana Belmonte']);
    $this->admin->assignRole(Role::Administrator->value);
});

it('invites a user who will create their own password', function (): void {
    $response = $this->actingAs($this->admin)->postJson('/api/users', document('users', [
        'name' => '  Paola Ríos ',
        'email' => 'paola@belleclinique.test',
        'role' => 'Asistente',
    ]));

    $invited = User::query()->where('email', 'paola@belleclinique.test')->sole();
    $response->assertCreated()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson([
            'data' => [
                'type' => 'users',
                'id' => (string) $invited->id,
                'attributes' => ['name' => 'Paola Ríos', 'email' => 'paola@belleclinique.test', 'status' => 'invited', 'is_active' => true, 'last_login_at' => null, 'specialist' => null],
                'links' => ['self' => url('/api/users/'.$invited->id)],
            ],
            'links' => ['self' => url('/api/users')],
        ]);
    expect($invited->password)->toBeNull()
        ->and($invited->is_active)->toBeTrue()
        ->and($invited->getRoleNames()->all())->toBe(['Asistente']);

    Notification::assertSentTo($invited, UserInvitation::class, function (UserInvitation $notification) use ($invited): bool {
        $mail = $notification->toMail($invited);
        $url = $mail->actionUrl;
        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);

        return str_starts_with($url, 'https://app.belleclinique.test/invitacion?')
            && $query['email'] === 'paola@belleclinique.test'
            && is_string($query['token'])
            && Password::broker('invitations')->tokenExists($invited, $query['token'])
            && $mail->subject === 'Te invitaron a Belle Clinique'
            && $mail->actionText === 'Crear mi contraseña';
    });
});

it('explains what to fix in the invitation form', function (array $input, string $field, string $message): void {
    User::factory()->create(['email' => 'claudia@belleclinique.test']);

    $this->actingAs($this->admin)
        ->postJson('/api/users', document('users', array_merge([
            'name' => 'Paola Ríos',
            'email' => 'paola@belleclinique.test',
            'role' => 'Asistente',
        ], $input)))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors([$field => $message]);

    expect(User::query()->where('email', 'paola@belleclinique.test')->exists())->toBeFalse();
    Notification::assertNothingSent();
})->with([
    'empty name' => [['name' => '   '], 'name', 'Escribe su nombre.'],
    'missing email' => [['email' => ''], 'email', 'Escribe un correo válido.'],
    'invalid email' => [['email' => 'paola@'], 'email', 'Escribe un correo válido.'],
    'email already registered' => [['email' => 'claudia@belleclinique.test'], 'email', 'Ese correo ya tiene una cuenta.'],
    'email registered with other casing' => [['email' => 'Claudia@BelleClinique.test'], 'email', 'Ese correo ya tiene una cuenta.'],
    'unknown role' => [['role' => 'Recepción'], 'role', 'Elige un rol.'],
]);

it('forbids inviting to a user without the Administración role', function (): void {
    $assistant = User::factory()->create();
    $assistant->assignRole(Role::Assistant->value);

    $this->actingAs($assistant)
        ->postJson('/api/users', document('users', ['name' => 'Paola Ríos', 'email' => 'paola@belleclinique.test', 'role' => 'Asistente']))
        ->assertForbidden();

    expect(User::query()->where('email', 'paola@belleclinique.test')->exists())->toBeFalse();
    Notification::assertNothingSent();
});
