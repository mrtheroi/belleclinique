<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Clients\Enums\MaritalStatus;
use Database\Factories\ClientFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A person the clinic attends, with the personal data of the clinical history form.
 *
 * @property int $id
 * @property string $name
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
        return (int) $this->birth_date->diffInYears(now());
    }
}
