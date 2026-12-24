<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Notifications\UserInvitation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

// Regression tests from the independent verification of T5a–T5d (see odd/tasks/foundation.md, L30).

beforeEach(function (): void {
    $this->admin = User::factory()->create(['name' => 'Ana Admin', 'email' => 'ana@b.test']);
    $this->admin->assignRole(Role::Administrator->value);
    $this->assistant = User::factory()->create(['name' => 'Clau', 'email' => 'clau@b.test']);
    $this->assistant->assignRole(Role::Assistant->value);
});

function inviteAndCaptureToken(object $t, string $email = 'nueva@b.test'): string
{
    Notification::fake();
    $t->actingAs($t->admin)->postJson('/api/users', document('users', ['name' => 'Nueva', 'email' => $email, 'role' => 'Asistente']))->assertCreated();
    $token = null;
    Notification::assertSentTo(User::query()->where('email', strtolower($email))->firstOrFail(), UserInvitation::class, function (UserInvitation $n, array $c, User $u) use (&$token): bool {
        $url = $n->toMail($u)->actionUrl;
        parse_str((string) parse_url($url, PHP_URL_QUERY), $q);
        $token = $q['token'];

        return true;
    });
    app('auth')->forgetGuards();

    return (string) $token;
}

// --- privilege escalation / authorization ---
it('P1 forbids assistant on every users endpoint', function (): void {
    $this->actingAs($this->assistant)->getJson('/api/users')->assertForbidden();
    $this->actingAs($this->assistant)->postJson('/api/users', document('users', ['name' => 'X', 'email' => 'x@b.test', 'role' => 'Administración']))->assertForbidden();
    $this->actingAs($this->assistant)->patchJson("/api/users/{$this->assistant->id}", document('users', ['role' => 'Administración'], $this->assistant->id))->assertForbidden();
    $this->actingAs($this->assistant)->patchJson("/api/users/{$this->admin->id}", document('users', ['is_active' => false], $this->admin->id))->assertForbidden();
    expect($this->assistant->fresh()->getRoleNames()->all())->toBe(['Asistente'])
        ->and($this->admin->fresh()->is_active)->toBeTrue()
        ->and(User::query()->where('email', 'x@b.test')->exists())->toBeFalse();
});

it('P2 forbids a user with no role', function (): void {
    $u = User::factory()->create();
    $this->actingAs($u)->getJson('/api/users')->assertForbidden();
});

it('P3 guest gets 401 on users endpoints', function (): void {
    $this->getJson('/api/users')->assertUnauthorized();
    $this->postJson('/api/users', document('users', []))->assertUnauthorized();
    $this->patchJson("/api/users/{$this->assistant->id}", document('users', ['is_active' => false], $this->assistant->id))->assertUnauthorized();
});

it('P4 ignores mass-assignment fields on update and invite', function (): void {
    $this->actingAs($this->admin)->patchJson("/api/users/{$this->assistant->id}", document('users', ['email' => 'hack@b.test', 'password' => 'newpass123', 'name' => 'Hacked'], $this->assistant->id))->assertOk();
    $a = $this->assistant->fresh();
    expect($a->email)->toBe('clau@b.test')->and($a->name)->toBe('Clau');

    Notification::fake();
    $this->actingAs($this->admin)->postJson('/api/users', document('users', ['name' => 'N', 'email' => 'n@b.test', 'role' => 'Asistente', 'password' => 'secret123', 'is_active' => false]))->assertCreated()->assertJsonPath('data.attributes.status', 'invited');
    $n = User::query()->where('email', 'n@b.test')->firstOrFail();
    expect($n->password)->toBeNull()->and($n->is_active)->toBeTrue();
});

// --- self protection shapes ---
it('P5 self-protection holds for other payload shapes', function (mixed $payload): void {
    $this->actingAs($this->admin)->patchJson("/api/users/{$this->admin->id}", document('users', $payload, $this->admin->id))->assertStatus(422);
    $a = $this->admin->fresh();
    expect($a->is_active)->toBeTrue()->and($a->getRoleNames()->all())->toBe(['Administración']);
})->with([
    'role same' => [['role' => 'Administración']],
    'is_active true' => [['is_active' => true]],
    'is_active 0' => [['is_active' => 0]],
    'is_active "0"' => [['is_active' => '0']],
    'both' => [['role' => 'Asistente', 'is_active' => false]],
    'role empty' => [['role' => '']],
    'role null' => [['role' => null]],
    'is_active null' => [['is_active' => null]],
    'is_active "false"' => [['is_active' => 'false']],
]);

it('P6 invalid shapes on another user give 422 not 500', function (mixed $payload): void {
    $this->actingAs($this->admin)->patchJson("/api/users/{$this->assistant->id}", document('users', $payload, $this->assistant->id))->assertStatus(422);
})->with([
    'role empty' => [['role' => '']],
    'role null' => [['role' => null]],
    'role array' => [['role' => ['Administración']]],
    'is_active null' => [['is_active' => null]],
    'is_active string' => [['is_active' => 'yes']],
]);

it('P7 patch unknown user is 404', function (): void {
    $this->actingAs($this->admin)->patchJson('/api/users/99999', document('users', ['is_active' => false], 99999))->assertNotFound();
});

// --- invite ---
it('P8 invite rejects case/space duplicates of existing mixed-case email', function (): void {
    User::factory()->create(['email' => 'Mixed.Case@B.test']);
    Notification::fake();
    $this->actingAs($this->admin)->postJson('/api/users', document('users', ['name' => 'N', 'email' => '  mixed.case@b.TEST ', 'role' => 'Asistente']))
        ->assertStatus(422)->assertJsonApiValidationErrors(['email' => 'Ese correo ya tiene una cuenta.']);
    Notification::assertNothingSent();
});

it('P9 invite validation messages and invalid role shapes', function (array $payload, string $field, string $msg): void {
    Notification::fake();
    $this->actingAs($this->admin)->postJson('/api/users', document('users', $payload))->assertStatus(422)->assertJsonApiValidationErrors([$field => $msg]);
    Notification::assertNothingSent();
})->with([
    'name blank' => [['name' => '   ', 'email' => 'a@b.test', 'role' => 'Asistente'], 'name', 'Escribe su nombre.'],
    'email array' => [['name' => 'A', 'email' => ['a@b.test'], 'role' => 'Asistente'], 'email', 'Escribe un correo válido.'],
    'email bad' => [['name' => 'A', 'email' => 'nope', 'role' => 'Asistente'], 'email', 'Escribe un correo válido.'],
    'role missing' => [['name' => 'A', 'email' => 'a@b.test'], 'role', 'Elige un rol.'],
    'role array' => [['name' => 'A', 'email' => 'a@b.test', 'role' => ['Asistente']], 'role', 'Elige un rol.'],
]);

it('P10 invite response leaks no password or token', function (): void {
    Notification::fake();
    $r = $this->actingAs($this->admin)->postJson('/api/users', document('users', ['name' => 'N', 'email' => 'n@b.test', 'role' => 'Asistente']))->assertCreated();
    expect(array_keys($r->json('data.attributes')))->toBe(['name', 'email', 'status', 'is_active', 'last_login_at', 'specialist']);
    $list = $this->actingAs($this->admin)->getJson('/api/users')->assertOk()->getContent();
    expect($list)->not->toContain('password')->not->toContain('token');
});

// --- accept invitation ---
it('P11 invited user cannot log in until accepting, then can; token single use', function (): void {
    $this->withHeader('Origin', 'http://localhost');
    $token = inviteAndCaptureToken($this);
    $this->postJson('/api/login', document('sessions', ['email' => 'nueva@b.test', 'password' => 'whatever1']))->assertStatus(422);
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'nueva@b.test', 'token' => $token, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))->assertNoContent();
    expect(auth()->check())->toBeFalse();
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'nueva@b.test', 'token' => $token, 'password' => 'otraclave9', 'password_confirmation' => 'otraclave9']))->assertStatus(422);
    $this->postJson('/api/login', document('sessions', ['email' => 'nueva@b.test', 'password' => 'secreto123']))->assertOk();
});

it('P12 token for one invitee cannot be used for another invitee', function (): void {
    $tokenA = inviteAndCaptureToken($this, 'a1@b.test');
    inviteAndCaptureToken($this, 'b1@b.test');
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'b1@b.test', 'token' => $tokenA, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))->assertStatus(422);
    expect(User::query()->where('email', 'b1@b.test')->first()->password)->toBeNull();
});

it('P13 invitation token cannot reset an existing account password even via another email casing', function (): void {
    $token = Password::broker('invitations')->createToken($this->assistant);
    $hash = $this->assistant->fresh()->password;
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'CLAU@b.test', 'token' => $token, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))->assertStatus(422);
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'clau@b.test', 'token' => $token, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))->assertStatus(422);
    expect($this->assistant->fresh()->password)->toBe($hash);
});

it('P14 expired invitation (just over 7 days) rejected, just under accepted', function (): void {
    $token = inviteAndCaptureToken($this);
    $this->travel(7 * 24 * 60 - 1)->minutes();
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'nueva@b.test', 'token' => $token, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))->assertNoContent();

    $token2 = inviteAndCaptureToken($this, 'otra@b.test');
    $this->travel(7 * 24 * 60 + 1)->minutes();
    $this->postJson('/api/invitations/accept', document('invitations', ['email' => 'otra@b.test', 'token' => $token2, 'password' => 'secreto123', 'password_confirmation' => 'secreto123']))
        ->assertStatus(422)->assertJsonApiValidationErrors(['token' => 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.']);
});

it('P15 accept with malformed input gives 422, not 500', function (array $payload): void {
    $this->postJson('/api/invitations/accept', document('invitations', $payload))->assertStatus(422);
})->with([
    'empty' => [[]],
    'arrays' => [['email' => ['x'], 'token' => ['y'], 'password' => ['z']]],
]);

it('P18 admin suspended mid-session loses admin endpoints (401)', function (): void {
    $this->withHeader('Origin', 'http://localhost');
    $this->postJson('/api/login', document('sessions', ['email' => 'ana@b.test', 'password' => 'password']))->assertOk();
    $this->getJson('/api/users')->assertOk();
    $this->admin->forceFill(['is_active' => false])->save();
    app('auth')->forgetGuards();
    $this->getJson('/api/users')->assertUnauthorized();
});

it('P19 demoted admin mid-session loses users endpoints (403)', function (): void {
    $this->withHeader('Origin', 'http://localhost');
    $other = User::factory()->create(['email' => 'o@b.test']);
    $other->assignRole(Role::Administrator->value);
    $this->postJson('/api/login', document('sessions', ['email' => 'o@b.test', 'password' => 'password']))->assertOk();
    $this->getJson('/api/users')->assertOk();
    DB::table('model_has_roles')->where('model_id', $other->id)->delete();
    $other->assignRole(Role::Assistant->value);
    app('auth')->forgetGuards();
    $this->getJson('/api/users')->assertForbidden();
});

it('P20 last_login_at set on login and not on failure; list shows null until first login', function (): void {
    $this->actingAs($this->admin)->getJson('/api/users')->assertJsonPath('data.1.last_login_at', null);
    app('auth')->forgetGuards();
    $this->withHeader('Origin', 'http://localhost');
    $this->postJson('/api/login', document('sessions', ['email' => 'clau@b.test', 'password' => 'wrong']))->assertStatus(422);
    expect($this->assistant->fresh()->last_login_at)->toBeNull();
    $this->postJson('/api/login', document('sessions', ['email' => 'clau@b.test', 'password' => 'password']))->assertOk();
    expect($this->assistant->fresh()->last_login_at)->not->toBeNull();
});

it('P21 login rejects inactive user with correct password and does not touch last_login_at', function (): void {
    $this->assistant->forceFill(['is_active' => false])->save();
    $this->postJson('/api/login', document('sessions', ['email' => 'clau@b.test', 'password' => 'password']))->assertStatus(422);
    expect($this->assistant->fresh()->last_login_at)->toBeNull();
});

it('P22 an admin can suspend another admin; then the list status is inactive', function (): void {
    $other = User::factory()->create();
    $other->assignRole(Role::Administrator->value);
    $this->actingAs($this->admin)->patchJson("/api/users/{$other->id}", document('users', ['is_active' => false], $other->id))->assertOk()->assertJsonPath('data.attributes.status', 'inactive');
});
