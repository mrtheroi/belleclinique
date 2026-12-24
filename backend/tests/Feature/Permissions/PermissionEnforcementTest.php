<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\Route;

beforeEach(function (): void {
    Route::middleware(['api', 'auth:sanctum', 'can:clients.view'])
        ->get('/api/test/clients', fn () => response()->json(['ok' => true]));
});

it('lets the administrator through any permission, including modules added later', function (): void {
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)->getJson('/api/test/clients')->assertOk();
    expect($admin->can('modules-added-later.delete'))->toBeTrue();
});

it('rejects a user whose role lacks the permission', function (): void {
    $assistant = userWithRole(Role::Assistant);

    $this->actingAs($assistant)->getJson('/api/test/clients')->assertForbidden();
});
