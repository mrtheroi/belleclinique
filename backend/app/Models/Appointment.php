<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Appointments\Enums\AppointmentStatus;
use Database\Factories\AppointmentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A patient's time with a specialist for one service. Date and times are on the clinic's clock; the duration and
 * price are what the service took and cost when it was booked.
 *
 * @property int $id
 * @property int $client_id
 * @property int $service_id
 * @property int $specialist_id
 * @property Carbon $date
 * @property string $starts_at
 * @property string $ends_at
 * @property int $duration_minutes
 * @property int $price_cents
 * @property AppointmentStatus $status
 * @property int $booked_by_id
 * @property-read Client $client
 * @property-read Service $service
 * @property-read User $specialist
 */
class Appointment extends Model
{
    /** @use HasFactory<AppointmentFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Client, $this>
     */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function specialist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'specialist_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
            'duration_minutes' => 'integer',
            'price_cents' => 'integer',
            'status' => AppointmentStatus::class,
        ];
    }
}
