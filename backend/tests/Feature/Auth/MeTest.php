<?php

declare(strict_types=1);

use App\Models\User;

it('returns the authenticated user', function (): void {
    $user = User::factory()->create(['email' => 'admin@bellaclinique.test']);

    $this->actingAs($user)
        ->getJson('/api/me')
        ->assertOk()
        ->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => 'admin@bellaclinique.test',
        ]]);
});

it('rejects an unauthenticated request', function (): void {
    $this->getJson('/api/me')->assertUnauthorized();
});
