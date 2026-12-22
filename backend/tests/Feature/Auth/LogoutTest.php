<?php

declare(strict_types=1);

use App\Models\User;

it('logs out the authenticated user', function (): void {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->withHeader('Origin', 'http://localhost')
        ->postJson('/api/logout')
        ->assertNoContent();

    $this->assertGuest('web');
});

it('rejects logout from an unauthenticated request', function (): void {
    $this->postJson('/api/logout')->assertUnauthorized();
});
