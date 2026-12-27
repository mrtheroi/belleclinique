<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Client;
use App\Modules\Clients\Enums\Sex;
use Illuminate\Database\Seeder;

/**
 * A hundred made-up patients to try the system with. Not part of DatabaseSeeder, so a real clinic never gets them:
 * php artisan db:seed --class=DemoClientsSeeder
 */
final class DemoClientsSeeder extends Seeder
{
    public function run(): void
    {
        $faker = fake('es_MX');

        Client::factory()->count(100)->state(function () use ($faker): array {
            $sex = $faker->randomElement(Sex::cases());

            return [
                'name' => $faker->firstName($sex === Sex::Female ? 'female' : 'male').' '.$faker->lastName().' '.$faker->lastName(),
                'sex' => $sex,
                'occupation' => $faker->randomElement(['Contadora', 'Maestra', 'Comerciante', 'Ingeniero', 'Diseñadora', 'Abogado', 'Enfermera', 'Estudiante', 'Hogar', 'Médico']),
                'address' => $faker->streetAddress().', '.$faker->city(),
                'phone' => $faker->numerify('55########'),
                'email' => $faker->unique()->safeEmail(),
            ];
        })->create();
    }
}
