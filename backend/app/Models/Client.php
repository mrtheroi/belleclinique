<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Clients\Enums\MaritalStatus;
use App\Modules\Clients\Enums\Sex;
use App\Modules\Users\Enums\Role;
use Carbon\CarbonImmutable;
use Database\Factories\ClientFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * A person the clinic attends, with the personal data of the clinical history form.
 *
 * @property int $id
 * @property string $name
 * @property string $search_name
 * @property Sex|null $sex
 * @property Carbon|null $birth_date
 * @property MaritalStatus|null $marital_status
 * @property string|null $occupation
 * @property string|null $language
 * @property string|null $religion
 * @property string|null $address
 * @property bool|null $has_allergies null until someone asks
 * @property string|null $allergies what the client is allergic to, when has_allergies
 * @property string $phone
 * @property string|null $email
 * @property Carbon $created_at
 * @property int|null $specialist_id the user in charge of her, when someone is
 * @property-read int $visits_count loaded by ClientService
 * @property-read Carbon|null $visits_max_date the day of the latest visit, loaded by ClientService
 * @property-read bool $photos_consent_signed loaded by ClientService
 * @property-read ClinicalHistory|null $clinicalHistory
 * @property-read User|null $specialist
 */
#[Fillable(['name', 'sex', 'birth_date', 'marital_status', 'occupation', 'language', 'religion', 'address', 'has_allergies', 'allergies', 'phone', 'email'])]
class Client extends Model
{
    /** @use HasFactory<ClientFactory> */
    use HasFactory;

    /**
     * Keeps a lowercase, accent-free copy of the name so search works the same on every database.
     */
    protected static function booted(): void
    {
        static::saving(function (Client $client): void {
            $client->search_name = self::searchable($client->name);
        });
    }

    /**
     * @return HasOne<ClinicalHistory, $this>
     */
    public function clinicalHistory(): HasOne
    {
        return $this->hasOne(ClinicalHistory::class);
    }

    /**
     * The times the clinic attended her: her finished appointments.
     *
     * @return HasMany<Appointment, $this>
     */
    public function visits(): HasMany
    {
        return $this->hasMany(Appointment::class)->where('status', AppointmentStatus::Finished);
    }

    /**
     * Her sessions: the appointments under way or finished, where something was or is being applied.
     *
     * @return HasMany<Appointment, $this>
     */
    public function treatmentSessions(): HasMany
    {
        return $this->hasMany(Appointment::class)->whereIn('status', [AppointmentStatus::InProgress, AppointmentStatus::Finished]);
    }

    /**
     * The consents she has signed.
     *
     * @return HasMany<Consent, $this>
     */
    public function consents(): HasMany
    {
        return $this->hasMany(Consent::class);
    }

    public static function searchable(string $text): string
    {
        return Str::lower(Str::ascii($text));
    }

    /**
     * @return array<string, string|class-string>
     */
    protected function casts(): array
    {
        return [
            'sex' => Sex::class,
            'birth_date' => 'date',
            'marital_status' => MaritalStatus::class,
            'has_allergies' => 'boolean',
            'visits_max_date' => 'date',
            'photos_consent_signed' => 'boolean',
        ];
    }

    public function age(): ?int
    {
        return $this->birth_date === null ? null : (int) $this->birth_date->diffInYears(self::clinicToday());
    }

    /**
     * The day the client was registered, on the clinic's calendar.
     */
    public function registeredOn(): string
    {
        return $this->created_at->copy()->setTimezone(self::clinicTimezone())->toDateString();
    }

    /**
     * Today on the clinic's calendar, as a date at midnight.
     */
    public static function clinicToday(): Carbon
    {
        return Carbon::today(self::clinicTimezone())->shiftTimezone(config()->string('app.timezone'));
    }

    public static function clinicTimezone(): string
    {
        return config()->string('clinic.timezone');
    }

    /**
     * The specialist in charge of her.
     *
     * @return BelongsTo<User, $this>
     */
    public function specialist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'specialist_id');
    }

    /**
     * The patients this person may see: a specialist those in her charge, plus anyone she attends today until that
     * appointment is finished or missed; everyone else all of them.
     *
     * @param  Builder<Client>  $query
     */
    #[Scope]
    protected function visibleTo(Builder $query, User $viewer): void
    {
        if (! $viewer->hasRole(Role::Specialist->value)) {
            return;
        }

        $query->where(fn (Builder $query) => $query
            ->where('specialist_id', $viewer->id)
            ->orWhereIn('id', Appointment::query()
                ->select('client_id')
                ->where('specialist_id', $viewer->id)
                ->whereDate('date', CarbonImmutable::now(config()->string('clinic.timezone'))->toDateString())
                ->whereNotIn('status', [AppointmentStatus::Finished, AppointmentStatus::NoShow, AppointmentStatus::Cancelled])));
    }

    /**
     * Whether this person may change the patient's personal data and who is in charge: a specialist only for the
     * patients in her charge, not for one she merely attends today.
     */
    public function isManagedBy(User $user): bool
    {
        return ! $user->hasRole(Role::Specialist->value) || $this->specialist_id === $user->id;
    }

    /**
     * A patient in a route is found only among those the signed-in person may see, so any other answers 404.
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
}
