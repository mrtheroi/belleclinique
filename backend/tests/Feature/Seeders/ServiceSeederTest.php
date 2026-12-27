<?php

declare(strict_types=1);

use App\Models\Service;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\ServiceSeeder;

it('adds the ten sample services of the design, offered and by area', function (): void {
    $this->seed(ServiceSeeder::class);

    expect(Service::query()->orderBy('id')->get()->map(fn (Service $service): array => [
        $service->name, $service->area, $service->duration_minutes, $service->price_cents, $service->is_active,
    ])->all())->toBe([
        ['Limpieza facial profunda', 'facial', 60, 95000, true],
        ['Hidratación facial', 'facial', 45, 120000, true],
        ['Peeling químico', 'facial', 45, 140000, true],
        ['Microneedling', 'facial', 60, 220000, true],
        ['Toxina botulínica', 'injectable', 30, 450000, true],
        ['Relleno de labios', 'injectable', 45, 580000, true],
        ['Valoración médica', 'injectable', 30, 50000, true],
        ['Masaje reductivo', 'body', 60, 85000, true],
        ['Radiofrecuencia corporal', 'body', 60, 130000, true],
        ['Drenaje linfático', 'body', 60, 90000, true],
    ]);
});

it('adds nothing twice, and leaves alone what the clinic already changed', function (): void {
    $this->seed(ServiceSeeder::class);
    Service::query()->where('name', 'Peeling químico')->update(['price_cents' => 150000, 'is_active' => false]);

    $this->seed(ServiceSeeder::class);

    expect(Service::query()->count())->toBe(10)
        ->and(Service::query()->where('name', 'Peeling químico')->sole()->only('price_cents', 'is_active'))
        ->toBe(['price_cents' => 150000, 'is_active' => false]);
});

it('runs with the rest of the seeders, so they can be searched by name', function (): void {
    config()->set('clinic.initial_admin', ['name' => 'Clinic Admin', 'email' => 'admin@bellaclinique.test', 'password' => 'initial-secret']);

    $this->seed(DatabaseSeeder::class);

    expect(Service::query()->where('search_name', 'toxina botulinica')->exists())->toBeTrue();
});
