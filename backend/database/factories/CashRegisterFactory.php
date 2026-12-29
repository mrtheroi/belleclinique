<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\CashRegister;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CashRegister>
 */
class CashRegisterFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return ['is_open' => true, 'opening_cents' => 200000, 'opened_by_id' => User::factory()];
    }

    public function closed(): self
    {
        return $this->state(['is_open' => null]);
    }
}
