<?php

declare(strict_types=1);

namespace App\Modules\Users\Services;

use App\Models\User;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Notifications\UserInvitation;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;

final class UserService
{
    /**
     * @return Collection<int, User>
     */
    public function list(): Collection
    {
        return User::query()->with('roles')->orderBy('id')->get();
    }

    public function invite(string $name, string $email, Role $role): User
    {
        return DB::transaction(function () use ($name, $email, $role): User {
            $user = User::query()->create([
                'name' => $name,
                'email' => $email,
                'password' => null,
                'is_active' => true,
            ]);
            $user->assignRole($role->value);

            $token = Password::broker('invitations')->createToken($user);
            $user->notify(new UserInvitation($token));

            return $user;
        });
    }
}
