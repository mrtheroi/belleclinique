<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Controllers;

use App\Models\User;
use App\Modules\Specialists\Services\SpecialistService;
use App\Modules\Users\Http\Requests\InviteUserRequest;
use App\Modules\Users\Http\Requests\ListUsersRequest;
use App\Modules\Users\Http\Requests\UpdateUserRequest;
use App\Modules\Users\Http\Resources\UserListItemResource;
use App\Modules\Users\Services\UserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

final class UserController
{
    public function __construct(
        private readonly UserService $users,
        private readonly SpecialistService $specialists,
    ) {}

    public function index(ListUsersRequest $request): AnonymousResourceCollection
    {
        return UserListItemResource::collection($this->users->list($request->pageNumber(), $request->pageSize()))
            ->additional(['meta' => ['active' => $this->users->activeCount(), 'specialists' => $this->specialists->count()]]);
    }

    public function show(User $user): UserListItemResource
    {
        return UserListItemResource::make($user);
    }

    public function store(InviteUserRequest $request): JsonResponse
    {
        $user = DB::transaction(function () use ($request): User {
            $user = $this->users->invite($request->name(), $request->email(), $request->role());
            if ($request->specialist() !== null) {
                $this->specialists->assign($user, $request->specialist());
            }

            return $user;
        });

        return UserListItemResource::make($user)->response()->setStatusCode(201);
    }

    public function update(UpdateUserRequest $request, User $user): UserListItemResource
    {
        $updated = DB::transaction(function () use ($request, $user): User {
            $updated = $this->users->update($request->actor(), $user, $request->role(), $request->isActive());
            if ($request->touchesSpecialist()) {
                $profile = $request->specialist();
                $profile === null
                    ? $this->specialists->stop($updated, $request->actor(), $request->handOverTo())
                    : $this->specialists->assign($updated, $profile);
            }

            return $updated;
        });

        return UserListItemResource::make($updated->load('specialist'));
    }

    public function resendInvitation(User $user): Response
    {
        $this->users->resendInvitation($user);

        return response()->noContent();
    }
}
