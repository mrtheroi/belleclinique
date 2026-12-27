<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::before(fn (User $user): ?bool => $user->hasRole(Role::Administrator->value) ? true : null);
        // The specialists make the patients' «A cargo» and the agenda's columns.
        Gate::define('specialists.list', fn (User $user): bool => $user->canAny(['clients.view', 'appointments.view']));
    }
}
