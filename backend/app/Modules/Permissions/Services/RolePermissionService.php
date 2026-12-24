<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Services;

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Contracts\Permission as PermissionContract;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

final class RolePermissionService
{
    public function __construct(private readonly PermissionCatalog $catalog) {}

    /**
     * @return Collection<int, RoleModel>
     */
    public function list(): Collection
    {
        return RoleModel::query()->with('permissions')->orderBy('id')->get();
    }

    /**
     * How many people have the role.
     */
    public function usersCount(RoleModel $role): int
    {
        return User::query()->whereHas('roles', fn ($query) => $query->whereKey($role->getKey()))->count();
    }

    public function isEditable(RoleModel $role): bool
    {
        return $role->name !== Role::Administrator->value;
    }

    /**
     * The role's permissions in catalog order; Administración always has all of them.
     *
     * @return list<string>
     */
    public function permissionsOf(RoleModel $role): array
    {
        if (! $this->isEditable($role)) {
            return $this->catalog->names();
        }

        $granted = $role->permissions->pluck('name')->all();

        return array_values(array_filter($this->catalog->names(), fn (string $name): bool => in_array($name, $granted, true)));
    }

    /**
     * What the user can do, through their role.
     *
     * @return list<string>
     */
    public function permissionsOfUser(User $user): array
    {
        $role = $user->roles->first();

        return $role instanceof RoleModel ? $this->permissionsOf($role) : [];
    }

    public function grant(RoleModel $role, string $permission): RoleModel
    {
        $this->ensureChangeable($role, $permission);

        $module = explode('.', $permission)[0];

        $role->givePermissionTo(array_map(
            fn (string $name): PermissionContract => Permission::findOrCreate($name, $role->guard_name),
            array_unique([$module.'.view', $permission]),
        ));

        return $role->load('permissions');
    }

    public function revoke(RoleModel $role, string $permission): RoleModel
    {
        $this->ensureChangeable($role, $permission);

        [$module, $action] = explode('.', $permission, 2);

        $revoked = $action === 'view'
            ? $role->permissions->filter(fn (Permission $granted): bool => str_starts_with($granted->name, $module.'.'))
            : $role->permissions->where('name', $permission);

        $role->revokePermissionTo($revoked->all());

        return $role->load('permissions');
    }

    private function ensureChangeable(RoleModel $role, string $permission): void
    {
        if (! $this->isEditable($role)) {
            throw ValidationException::withMessages(['role' => 'Administración siempre tiene acceso completo.']);
        }

        if (! in_array($permission, $this->catalog->names(), true)) {
            throw ValidationException::withMessages(['permission' => 'Ese permiso no existe.']);
        }
    }
}
