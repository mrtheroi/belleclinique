<?php

declare(strict_types=1);

namespace App\Modules\Auth\Services;

use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class AuthService
{
    private const int MAX_FAILED_ATTEMPTS = 3;

    private const int LOCKOUT_SECONDS = 60;

    /**
     * @throws ValidationException
     */
    public function login(string $email, string $password, string $ip): User
    {
        $attemptsKey = 'login-attempts|'.Str::transliterate(Str::lower($email).'|'.$ip);
        $lockoutKey = 'login-lockout|'.Str::transliterate(Str::lower($email).'|'.$ip);

        if (RateLimiter::tooManyAttempts($lockoutKey, 1)) {
            throw ValidationException::withMessages([
                'email' => __('auth.throttle', ['seconds' => RateLimiter::availableIn($lockoutKey)]),
            ])->status(429);
        }

        if (! Auth::guard('web')->attempt(['email' => $email, 'password' => $password, 'is_active' => true])) {
            if (RateLimiter::hit($attemptsKey, self::LOCKOUT_SECONDS) >= self::MAX_FAILED_ATTEMPTS) {
                // The lockout window starts at the failure that reaches the limit, not at the first one.
                RateLimiter::hit($lockoutKey, self::LOCKOUT_SECONDS);
                RateLimiter::clear($attemptsKey);
            }

            throw ValidationException::withMessages(['email' => __('auth.failed')]);
        }

        RateLimiter::clear($attemptsKey);

        /** @var User $user */
        $user = Auth::guard('web')->user();
        $user->forceFill(['last_login_at' => now()])->save();

        return $user;
    }

    public function logout(): void
    {
        Auth::guard('web')->logout();
    }
}
