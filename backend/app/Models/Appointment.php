<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Users\Enums\Role;
use Database\Factories\AppointmentFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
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
 * @property-read TreatmentRecord|null $treatmentRecord
 */
class Appointment extends Model
{
    /** @use HasFactory<AppointmentFactory> */
    use HasFactory;

    /**
     * Whether the person reading it may open the patient's file; set by AppointmentService::withClientAccess,
     * never stored.
     */
    public bool $viewerMayOpenClient = false;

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
     * What was applied in it, once someone captures it.
     *
     * @return HasOne<TreatmentRecord, $this>
     */
    public function treatmentRecord(): HasOne
    {
        return $this->hasOne(TreatmentRecord::class);
    }

    /**
     * The appointments this person may see: a specialist only her own, everyone else all of them.
     *
     * @param  Builder<Appointment>  $query
     */
    #[Scope]
    protected function visibleTo(Builder $query, User $viewer): void
    {
        if ($viewer->hasRole(Role::Specialist->value)) {
            $query->where('specialist_id', $viewer->id);
        }
    }

    /**
     * An appointment in a route is found only among those the signed-in person may see, so any other answers 404.
     *
     * @param  mixed  $value
     * @param  string|null  $field
     */
    #[\Override]
    public function resolveRouteBinding($value, $field = null): ?self
    {
        $viewer = auth()->user();
        $query = self::query()->where($field ?? $this->getRouteKeyName(), $value);

        return $viewer instanceof User ? $query->visibleTo($viewer)->first() : $query->first();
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
