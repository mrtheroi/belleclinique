<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Role as RoleModel;
use Spatie\Permission\PermissionRegistrar;

/**
 * «Especialista» joins the roles of a clinic that already runs: it starts without permissions,
 * which Administración gives from the Roles screen.
 */
return new class extends Migration
{
    public function up(): void
    {
        RoleModel::findOrCreate(Role::Specialist->value, 'web');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        RoleModel::query()->where('name', Role::Specialist->value)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
