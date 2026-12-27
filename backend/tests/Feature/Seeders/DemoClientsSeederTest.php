<?php

declare(strict_types=1);

use App\Models\Client;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoClientsSeeder;

it('adds a hundred sample patients, women and men, findable by name and phone', function (): void {
    $this->seed(DemoClientsSeeder::class);

    $clients = Client::query()->get();
    expect($clients)->toHaveCount(100)
        ->and($clients->pluck('sex')->map->value->unique()->sort()->values()->all())->toBe(['female', 'male'])
        ->and($clients->every(fn (Client $client): bool => preg_match('/^\d{10}$/', $client->phone) === 1))->toBeTrue()
        ->and($clients->every(fn (Client $client): bool => $client->search_name !== '' && $client->specialist_id === null))->toBeTrue();
});

it('is left out of the seeding of a real clinic', function (): void {
    $this->seed(DatabaseSeeder::class);

    expect(Client::query()->count())->toBe(0);
});
