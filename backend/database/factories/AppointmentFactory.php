<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Appointments\Enums\AppointmentStatus;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Appointment>
 */
final class AppointmentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'client_id' => Client::factory(),
            'service_id' => Service::factory(),
            'specialist_id' => User::factory(),
            'date' => '2026-12-29',
            'starts_at' => '11:00:00',
            'ends_at' => '11:30:00',
            'duration_minutes' => 30,
            'price_cents' => 95000,
            'status' => AppointmentStatus::Pending,
            'booked_by_id' => User::factory(),
        ];
    }
}
