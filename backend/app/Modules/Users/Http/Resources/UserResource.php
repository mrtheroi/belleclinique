<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Resources;

use App\Models\User;
use App\Modules\Permissions\Services\RolePermissionService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
final class UserResource extends JsonResource
{
    public function __construct(private readonly User $user)
    {
        parent::__construct($user);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->user->getRoleNames()->first(),
            'permissions' => app(RolePermissionService::class)->permissionsOfUser($this->user),
        ];
    }
}
