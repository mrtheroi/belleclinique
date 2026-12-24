<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use Database\Factories\ClinicalHistoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * The clinical history of a client: the answers of the paper form, saved in pauses until it is signed.
 *
 * @property int $id
 * @property ClinicalHistoryStatus $status
 * @property array<string, mixed> $answers
 * @property string|null $signature PNG data URL of the client's signature, once complete
 * @property Carbon|null $completed_at
 * @property-read Client $client
 * @property-read User|null $capturedBy
 */
class ClinicalHistory extends Model
{
    /** @use HasFactory<ClinicalHistoryFactory> */
    use HasFactory;

    /**
     * @return array<string, string|class-string>
     */
    protected function casts(): array
    {
        return [
            'status' => ClinicalHistoryStatus::class,
            'answers' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Client, $this>
     */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function capturedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'captured_by_id');
    }

    /**
     * The day it was completed, on the clinic's calendar.
     */
    public function completedOn(): ?string
    {
        return $this->completed_at?->copy()->setTimezone(Client::clinicTimezone())->toDateString();
    }
}
