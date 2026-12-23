<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Role as RoleModel;

return new class extends Migration
{
    public function up(): void
    {
        foreach (Role::cases() as $role) {
            RoleModel::findOrCreate($role->value, 'web');
        }
    }

    public function down(): void
    {
        RoleModel::query()->whereIn('name', array_column(Role::cases(), 'value'))->delete();
    }
};
