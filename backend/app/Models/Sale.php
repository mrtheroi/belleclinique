<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Sales\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * What a patient paid, all at once and in one way.
 *
 * @property int $id
 * @property string $key
 * @property int $cash_register_id
 * @property int $client_id
 * @property Carbon $sold_on
 * @property PaymentMethod $payment_method
 * @property int $subtotal_cents
 * @property int $discount_percent
 * @property int $total_cents
 * @property int $charged_by_id
 * @property Carbon $created_at
 * @property Carbon|null $cancelled_at null while it stands
 * @property int|null $cancelled_by_id
 * @property string|null $cancellation_reason
 * @property-read User|null $cancelledBy
 * @property-read Client $client
 */
class Sale extends Model
{
    /** The design's folios have four digits from the start. */
    public function folio(): string
    {
        return 'V-'.(1000 + $this->id);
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
    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by_id');
    }

    /**
     * @return HasMany<SaleLine, $this>
     */
    public function lines(): HasMany
    {
        return $this->hasMany(SaleLine::class)->orderBy('id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sold_on' => 'date:Y-m-d',
            'payment_method' => PaymentMethod::class,
            'subtotal_cents' => 'integer',
            'discount_percent' => 'integer',
            'total_cents' => 'integer',
            'cancelled_at' => 'datetime',
        ];
    }
}
