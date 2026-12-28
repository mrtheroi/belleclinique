<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Appointment;
use Illuminate\Http\Request;

/**
 * An appointment with what the agenda shows on its card and in its detail: who, what, when, with whom and where.
 */
final class AppointmentResource extends Resource
{
    public function __construct(private readonly Appointment $appointment)
    {
        parent::__construct($appointment);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'appointments';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $appointment = $this->appointment;

        return [
            'date' => $appointment->date->format('Y-m-d'),
            'starts_at' => substr($appointment->starts_at, 0, 5),
            'ends_at' => substr($appointment->ends_at, 0, 5),
            'duration_minutes' => $appointment->duration_minutes,
            // Pesos, as the clinic writes them: 950 or 900.5.
            'price' => $appointment->price_cents % 100 === 0
                ? intdiv($appointment->price_cents, 100)
                : $appointment->price_cents / 100,
            'status' => $appointment->status->value,
            'client_id' => (string) $appointment->client_id,
            'client_name' => $appointment->client->name,
            'service_id' => (string) $appointment->service_id,
            'service_name' => $appointment->service->name,
            'area' => $appointment->service->area,
            'specialist_id' => (string) $appointment->specialist_id,
            'specialist_name' => $appointment->specialist->name,
            'room' => $appointment->specialist->specialist?->room,
            'can_view_client' => $appointment->viewerMayOpenClient,
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/appointments/'.$this->appointment->id)];
    }
}
