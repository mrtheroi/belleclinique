<?php

declare(strict_types=1);

namespace App\Modules\Users\Services;

use App\Models\User;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Notifications\UserInvitation;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

final class UserService
{
    /**
     * @return Collection<int, User>
     */
    /**
     * @return LengthAwarePaginator<int, User>
     */
    public function list(int $pageNumber, int $pageSize): LengthAwarePaginator
    {
        return User::query()->with(['roles', 'specialist'])->withCount('patientsInCharge')->orderBy('id')
            ->paginate(perPage: $pageSize, pageName: 'page[number]', page: $pageNumber)
            ->appends(['page' => ['size' => $pageSize]]);
    }

    /**
     * Users with access, pending invitations included: everyone but the suspended accounts.
     */
    public function activeCount(): int
    {
        return User::query()->where('is_active', true)->count();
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

            $this->sendInvitation($user);

            return $user;
        });
    }

    public function update(User $actor, User $user, ?Role $role, ?bool $isActive): User
    {
        if ($actor->is($user)) {
            $message = 'Nadie puede quitarse el acceso a sí mismo.';
            $errors = array_filter(['role' => $role === null ? null : $message, 'is_active' => $isActive === null ? null : $message]);
            if ($errors !== []) {
                throw ValidationException::withMessages($errors);
            }
        }

        if ($role !== null) {
            $user->syncRoles([$role->value]);
        }

        if ($isActive !== null) {
            $user->forceFill(['is_active' => $isActive])->save();
        }

        return $user->load('roles');
    }

    public function resendInvitation(User $user): void
    {
        if ($user->password !== null) {
            throw ValidationException::withMessages(['user' => 'Esta persona ya creó su contraseña.']);
        }

        $this->sendInvitation($user);
    }

    private function sendInvitation(User $user): void
    {
        $token = Password::broker('invitations')->createToken($user);
        $user->notify(new UserInvitation($token));
    }
}
