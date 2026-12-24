<?php

declare(strict_types=1);

use App\Models\User;

beforeEach(function (): void {
    $this->withHeader('Origin', 'http://localhost');
});

it('ends the session of a user whose access was suspended', function (): void {
    $user = User::factory()->create(['email' => 'claudia@belleclinique.test']);
    $this->postJson('/api/login', document('sessions', ['email' => 'claudia@belleclinique.test', 'password' => 'password']))->assertOk();
    $this->getJson('/api/me')->assertOk();

    $user->forceFill(['is_active' => false])->save();
    app('auth')->forgetGuards();

    $this->getJson('/api/me')->assertUnauthorized();
    app('auth')->forgetGuards();
    $user->forceFill(['is_active' => true])->save();
    $this->getJson('/api/me')->assertUnauthorized();
});
