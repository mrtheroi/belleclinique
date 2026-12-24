<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Http\Requests\LoginRequest;
use App\Modules\Auth\Services\AuthService;
use App\Modules\Users\Http\Resources\UserResource;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class AuthController
{
    public function __construct(private readonly AuthService $auth) {}

    public function login(LoginRequest $request): UserResource
    {
        $user = $this->auth->login($request->email(), $request->password(), (string) $request->ip());
        $request->session()->regenerate();

        return new UserResource($user);
    }

    public function me(#[CurrentUser] User $user): UserResource
    {
        return new UserResource($user);
    }

    public function logout(Request $request): Response
    {
        $this->auth->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
