<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Http\Resources;

use App\Modules\Permissions\Services\RolePermissionService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Spatie\Permission\Models\Role;

/**
 * @mixin Role
 */
final class RoleResource extends JsonResource
{
    public function __construct(private readonly Role $role)
    {
        parent::__construct($role);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $service = app(RolePermissionService::class);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'editable' => $service->isEditable($this->role),
            'permissions' => $service->permissionsOf($this->role),
        ];
    }
}
