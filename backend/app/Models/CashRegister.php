<?php

declare(strict_types=1);

namespace App\Models;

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
 * @property-read User $openedBy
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
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_open' => 'boolean', 'opening_cents' => 'integer'];
    }
}
