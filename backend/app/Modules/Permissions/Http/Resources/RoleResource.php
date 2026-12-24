<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Modules\Permissions\Services\RolePermissionService;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;

final class RoleResource extends Resource
{
    public function __construct(private readonly Role $role)
    {
        parent::__construct($role);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'roles';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $service = app(RolePermissionService::class);

        return [
            'name' => $this->role->name,
            'editable' => $service->isEditable($this->role),
            'permissions' => $service->permissionsOf($this->role),
            'users_count' => $service->usersCount($this->role),
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => route('roles.show', $this->role)];
    }
}
