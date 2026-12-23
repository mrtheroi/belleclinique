<?php

declare(strict_types=1);

namespace App\Modules\Users\Services;

use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

final class UserService
{
    /**
     * @return Collection<int, User>
     */
    public function list(): Collection
    {
        return User::query()->with('roles')->orderBy('id')->get();
    }
}
