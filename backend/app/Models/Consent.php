<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Clients\Enums\ConsentKind;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A consent the patient signed. It is never changed: signing again adds another.
 *
 * @property int $id
 * @property int $client_id
 * @property ConsentKind $kind
 * @property string $title
 * @property string $text exactly as it was read and signed
 * @property string $signature the drawing, as a PNG data URL
 * @property int $captured_by_id
 * @property Carbon $signed_at
 * @property-read User $capturedBy
 */
class Consent extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['kind' => ConsentKind::class, 'signed_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function capturedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'captured_by_id');
    }

    /**
     * The day it was signed on the clinic's calendar.
     */
    public function signedOn(): string
    {
        return $this->signed_at->copy()->setTimezone(Client::clinicTimezone())->toDateString();
    }
}
