<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Appointment;
use Illuminate\Http\Request;

/**
 * A session on the patient's file: the appointment and what was applied in it. Its id is the appointment's.
 */
final class TreatmentSessionResource extends Resource
{
    public function __construct(private readonly Appointment $appointment)
    {
        parent::__construct($appointment);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'treatment-sessions';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        $record = $this->appointment->treatmentRecord;

        return [
            'date' => $this->appointment->date->format('Y-m-d'),
            'status' => $this->appointment->status->value,
            'service_name' => $this->appointment->service->name,
            'specialist_name' => $this->appointment->specialist->name,
            'recorded' => $record !== null,
            'revision' => $record->revision ?? 0,
            'lot' => $record?->lot,
            'dose' => $record?->dose,
            'note' => $record?->note,
        ];
    }
}
