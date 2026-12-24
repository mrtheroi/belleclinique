<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\User;
use App\Modules\Permissions\Http\Resources\RoleResource;
use App\Modules\Permissions\Services\RolePermissionService;
use Illuminate\Http\Request;

/**
 * The signed-in user, with what they can do.
 */
final class UserResource extends Resource
{
    public function __construct(private readonly User $user)
    {
        parent::__construct($user);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'users';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'name' => $this->user->name,
            'email' => $this->user->email,
            'permissions' => app(RolePermissionService::class)->permissionsOfUser($this->user),
        ];
    }

    /**
     * @return array<string, class-string>
     */
    #[\Override]
    public function toRelationships(Request $request): array
    {
        return ['roles' => RoleResource::class];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => route('users.show', $this->user)];
    }
}
