<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Controllers;

use App\Modules\Permissions\Http\Resources\RoleResource;
use App\Modules\Permissions\Services\RolePermissionService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Spatie\Permission\Models\Role;

final class RoleController
{
    public function __construct(private readonly RolePermissionService $roles) {}

    public function index(): AnonymousResourceCollection
    {
        return RoleResource::collection($this->roles->list());
    }

    public function show(Role $role): RoleResource
    {
        return RoleResource::make($role->load('permissions'));
    }

    public function grant(Role $role, string $permission): RoleResource
    {
        return RoleResource::make($this->roles->grant($role, $permission));
    }

    public function revoke(Role $role, string $permission): RoleResource
    {
        return RoleResource::make($this->roles->revoke($role, $permission));
    }
}
