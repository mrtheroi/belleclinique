<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Client;
use App\Models\ClinicalHistory;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ClinicalHistory>
 */
class ClinicalHistoryFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'client_id' => Client::factory(),
            'status' => ClinicalHistoryStatus::Draft,
            'answers' => ['reason' => 'Manchas en las mejillas'],
        ];
    }
}
