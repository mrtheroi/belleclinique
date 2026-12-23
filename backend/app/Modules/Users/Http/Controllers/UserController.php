<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Controllers;

use App\Modules\Users\Http\Resources\UserListItemResource;
use App\Modules\Users\Services\UserService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class UserController
{
    public function __construct(private readonly UserService $users) {}

    public function index(): AnonymousResourceCollection
    {
        return UserListItemResource::collection($this->users->list());
    }
}
