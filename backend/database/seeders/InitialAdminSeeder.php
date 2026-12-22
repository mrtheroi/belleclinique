<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

final class InitialAdminSeeder extends Seeder
{
    public function run(): void
    {
        User::query()->firstOrCreate(
            ['email' => config()->string('clinic.initial_admin.email')],
            [
                'name' => config()->string('clinic.initial_admin.name'),
                'password' => config()->string('clinic.initial_admin.password'),
                'is_active' => true,
            ],
        );
    }
}
