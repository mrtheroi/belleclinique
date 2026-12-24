<?php

declare(strict_types=1);

namespace App\Modules\Permissions\Services;

final class PermissionCatalog
{
    /**
     * @return list<array{module: string, label: string, description: string, actions: list<string>}>
     */
    public function modules(): array
    {
        /** @var list<array{module: string, label: string, description: string, actions: list<string>}> $modules */
        $modules = config()->array('permissions.modules');

        return $modules;
    }

    /**
     * Every grantable permission name, in catalog order.
     *
     * @return list<string>
     */
    public function names(): array
    {
        $names = [];
        foreach ($this->modules() as $module) {
            foreach ($module['actions'] as $action) {
                $names[] = $module['module'].'.'.$action;
            }
        }

        return $names;
    }
}
