<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;

/**
 * The ten sample services of the design, so the agenda has something to book. A service the clinic already has keeps
 * what the clinic set.
 */
final class ServiceSeeder extends Seeder
{
    /** @var list<array{0: string, 1: string, 2: int, 3: int}> name, area, minutes, price in pesos */
    private const array SERVICES = [
        ['Limpieza facial profunda', 'facial', 60, 950],
        ['Hidratación facial', 'facial', 45, 1200],
        ['Peeling químico', 'facial', 45, 1400],
        ['Microneedling', 'facial', 60, 2200],
        ['Toxina botulínica', 'injectable', 30, 4500],
        ['Relleno de labios', 'injectable', 45, 5800],
        ['Valoración médica', 'injectable', 30, 500],
        ['Masaje reductivo', 'body', 60, 850],
        ['Radiofrecuencia corporal', 'body', 60, 1300],
        ['Drenaje linfático', 'body', 60, 900],
    ];

    public function run(): void
    {
        foreach (self::SERVICES as [$name, $area, $minutes, $pesos]) {
            $searchName = Service::searchable($name);
            if (Service::query()->where('search_name', $searchName)->exists()) {
                continue;
            }

            // The search name is set here too: the database seeder runs without model events.
            (new Service)->forceFill([
                'name' => $name, 'search_name' => $searchName, 'area' => $area,
                'duration_minutes' => $minutes, 'price_cents' => $pesos * 100, 'is_active' => true,
            ])->save();
        }
    }
}
