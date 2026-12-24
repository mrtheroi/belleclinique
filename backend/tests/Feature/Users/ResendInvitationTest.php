<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Notifications\UserInvitation;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

beforeEach(function (): void {
    Notification::fake();
    $this->admin = User::factory()->create();
    $this->admin->assignRole(Role::Administrator->value);
    $this->invited = User::factory()->create(['name' => 'Paola Ríos', 'email' => 'paola@belleclinique.test', 'password' => null]);
    $this->invited->assignRole(Role::Assistant->value);
});

function sentInvitationToken(User $user): string
{
    $token = '';
    Notification::assertSentTo($user, UserInvitation::class, function (UserInvitation $notification) use ($user, &$token): bool {
        parse_str((string) parse_url($notification->toMail($user)->actionUrl, PHP_URL_QUERY), $query);
        $token = is_string($query['token'] ?? null) ? $query['token'] : '';

        return true;
    });

    return $token;
}

it('sends a new invitation link and retires the previous one', function (): void {
    $previous = Password::broker('invitations')->createToken($this->invited);

    $this->actingAs($this->admin)
        ->postJson("/api/users/{$this->invited->id}/invitation")
        ->assertNoContent();

    $token = sentInvitationToken($this->invited);
    $broker = Password::broker('invitations');
    expect($token)->not->toBe('')
        ->and($broker->tokenExists($this->invited, $token))->toBeTrue()
        ->and($broker->tokenExists($this->invited, $previous))->toBeFalse();
});

it('does not resend to someone who already created their password', function (): void {
    $member = User::factory()->create();

    $this->actingAs($this->admin)
        ->postJson("/api/users/{$member->id}/invitation")
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors(['user' => 'Esta persona ya creó su contraseña.']);

    Notification::assertNothingSent();
    expect(Password::broker('invitations')->getRepository()->recentlyCreatedToken($member))->toBeFalse();
});

it('forbids resending to a user without the Administración role', function (): void {
    $assistant = User::factory()->create();
    $assistant->assignRole(Role::Assistant->value);

    $this->actingAs($assistant)
        ->postJson("/api/users/{$this->invited->id}/invitation")
        ->assertForbidden();

    Notification::assertNothingSent();
});
