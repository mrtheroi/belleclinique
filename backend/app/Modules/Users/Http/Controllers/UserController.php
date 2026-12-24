<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Controllers;

use App\Models\User;
use App\Modules\Users\Http\Requests\InviteUserRequest;
use App\Modules\Users\Http\Requests\ListUsersRequest;
use App\Modules\Users\Http\Requests\UpdateUserRequest;
use App\Modules\Users\Http\Resources\UserListItemResource;
use App\Modules\Users\Services\UserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

final class UserController
{
    public function __construct(private readonly UserService $users) {}

    public function index(ListUsersRequest $request): AnonymousResourceCollection
    {
        return UserListItemResource::collection($this->users->list($request->pageNumber(), $request->pageSize()))
            ->additional(['meta' => ['active' => $this->users->activeCount()]]);
    }

    public function show(User $user): UserListItemResource
    {
        return UserListItemResource::make($user);
    }

    public function store(InviteUserRequest $request): JsonResponse
    {
        $user = $this->users->invite($request->name(), $request->email(), $request->role());

        return UserListItemResource::make($user)->response()->setStatusCode(201);
    }

    public function update(UpdateUserRequest $request, User $user): UserListItemResource
    {
        return UserListItemResource::make($this->users->update($request->actor(), $user, $request->role(), $request->isActive()));
    }

    public function resendInvitation(User $user): Response
    {
        $this->users->resendInvitation($user);

        return response()->noContent();
    }
}
