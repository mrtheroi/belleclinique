<?php

declare(strict_types=1);

namespace App\Modules\Users\Services;

use App\Models\User;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

final class InvitationService
{
    private const string INVALID_LINK = 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.';

    public function accept(string $email, string $token, string $password): void
    {
        $stillInvited = User::query()->where('email', $email)->whereNull('password')->exists();
        if (! $stillInvited) {
            throw ValidationException::withMessages(['token' => self::INVALID_LINK]);
        }

        $status = Password::broker('invitations')->reset(
            ['email' => $email, 'token' => $token, 'password' => $password],
            function (User $user, string $password): void {
                $user->forceFill(['password' => $password])->save();
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => self::INVALID_LINK]);
        }
    }
}
