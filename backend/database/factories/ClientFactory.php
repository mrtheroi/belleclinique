<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Client;
use App\Modules\Clients\Enums\MaritalStatus;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Client>
 */
class ClientFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->firstName('female').' '.fake()->lastName(),
            'birth_date' => fake()->dateTimeBetween('-60 years', '-18 years')->format('Y-m-d'),
            'marital_status' => fake()->randomElement(MaritalStatus::cases()),
            'occupation' => fake()->jobTitle(),
            'language' => 'Español',
            'religion' => 'Católica',
            'address' => fake()->streetAddress(),
            'allergies' => 'Ninguna',
            'phone' => fake()->numerify('55########'),
            'email' => fake()->unique()->safeEmail(),
        ];
    }
}
