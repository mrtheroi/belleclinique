<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Database\Seeder;
use InvalidArgumentException;

final class InitialAdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = config()->string('clinic.initial_admin.email');
        $password = config()->string('clinic.initial_admin.password');

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('CLINIC_ADMIN_EMAIL must be a valid email address.');
        }

        if ($password === '') {
            throw new InvalidArgumentException('CLINIC_ADMIN_PASSWORD must not be empty.');
        }

        $admin = User::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => config()->string('clinic.initial_admin.name'),
                'password' => $password,
                'is_active' => true,
            ],
        );

        if (! $admin->hasRole(Role::Administrator->value)) {
            $admin->assignRole(Role::Administrator->value);
        }
    }
}
