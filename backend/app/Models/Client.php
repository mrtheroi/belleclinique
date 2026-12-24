<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Clients\Enums\MaritalStatus;
use Database\Factories\ClientFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * A person the clinic attends, with the personal data of the clinical history form.
 *
 * @property int $id
 * @property string $name
 * @property string $search_name
 * @property Carbon $birth_date
 * @property MaritalStatus $marital_status
 * @property string $occupation
 * @property string $language
 * @property string $religion
 * @property string $address
 * @property string $allergies
 * @property string $phone
 * @property string $email
 * @property Carbon $created_at
 */
#[Fillable(['name', 'birth_date', 'marital_status', 'occupation', 'language', 'religion', 'address', 'allergies', 'phone', 'email'])]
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
            'birth_date' => 'date',
            'marital_status' => MaritalStatus::class,
        ];
    }

    public function age(): int
    {
        return (int) $this->birth_date->diffInYears(self::clinicToday());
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

    private static function clinicTimezone(): string
    {
        return config()->string('clinic.timezone');
    }
}
