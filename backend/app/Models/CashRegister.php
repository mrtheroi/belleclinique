<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Sales\Enums\PaymentMethod;
use Database\Factories\CashRegisterFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * The cash drawer from the moment someone opens it until its cut. What is charged goes into the open one.
 *
 * @property int $id
 * @property bool|null $is_open null once closed
 * @property int $opening_cents the cash it starts with
 * @property int $opened_by_id
 * @property Carbon $created_at when it was opened
 * @property Carbon|null $closed_at
 * @property int|null $closed_by_id
 * @property int|null $expected_cents the cash there should have been at its cut
 * @property int|null $counted_cents
 * @property-read User $openedBy
 * @property-read User|null $closedBy
 */
class CashRegister extends Model
{
    /** @use HasFactory<CashRegisterFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<User, $this>
     */
    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by_id');
    }

    /**
     * What was charged in it by each payment method, in cents, without the cancelled sales.
     *
     * @return array<value-of<PaymentMethod>, int>
     */
    public function totals(): array
    {
        $totals = [];
        foreach (PaymentMethod::cases() as $method) {
            $totals[$method->value] = (int) Sale::query()->where('cash_register_id', $this->id)
                ->whereNull('cancelled_at')->where('payment_method', $method)->sum('total_cents');
        }

        return $totals;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_open' => 'boolean', 'opening_cents' => 'integer', 'closed_at' => 'datetime', 'expected_cents' => 'integer', 'counted_cents' => 'integer'];
    }
}
