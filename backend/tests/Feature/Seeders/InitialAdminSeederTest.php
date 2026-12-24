<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Database\Seeders\InitialAdminSeeder;
use Illuminate\Support\Facades\Hash;

beforeEach(function (): void {
    config()->set('clinic.initial_admin', [
        'name' => 'Clinic Admin',
        'email' => 'admin@bellaclinique.test',
        'password' => 'initial-secret',
    ]);
});

it('creates the initial administrator from configuration', function (): void {
    $this->seed(InitialAdminSeeder::class);

    $admin = User::query()->where('email', 'admin@bellaclinique.test')->sole();

    expect($admin->name)->toBe('Clinic Admin')
        ->and($admin->is_active)->toBeTrue()
        ->and(Hash::check('initial-secret', $admin->password))->toBeTrue();
});

it('gives the initial administrator the Administración role', function (): void {
    $this->seed(InitialAdminSeeder::class);

    $admin = User::query()->where('email', 'admin@bellaclinique.test')->sole();

    expect($admin->getRoleNames()->all())->toBe(['Administración']);
});

it('gives the role to an administrator created before roles existed', function (): void {
    User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $this->seed(InitialAdminSeeder::class);
    $this->seed(InitialAdminSeeder::class);

    $admin = User::query()->where('email', 'admin@bellaclinique.test')->sole();
    expect($admin->hasRole(Role::Administrator->value))->toBeTrue()
        ->and($admin->roles()->count())->toBe(1);
});

it('does not duplicate or overwrite the administrator when run again', function (): void {
    $this->seed(InitialAdminSeeder::class);
    User::query()->where('email', 'admin@bellaclinique.test')->update(['password' => Hash::make('changed-later')]);

    $this->seed(InitialAdminSeeder::class);

    $admins = User::query()->where('email', 'admin@bellaclinique.test')->get();
    expect($admins)->toHaveCount(1)
        ->and(Hash::check('changed-later', $admins->sole()->password))->toBeTrue();
});

it('refuses to create an administrator with empty or invalid configuration', function (array $override): void {
    config()->set('clinic.initial_admin', array_merge(config('clinic.initial_admin'), $override));

    expect(fn () => $this->seed(InitialAdminSeeder::class))
        ->toThrow(InvalidArgumentException::class);

    expect(User::query()->count())->toBe(0);
})->with([
    'empty email' => [['email' => '']],
    'invalid email' => [['email' => 'not-an-email']],
    'empty password' => [['password' => '']],
]);
