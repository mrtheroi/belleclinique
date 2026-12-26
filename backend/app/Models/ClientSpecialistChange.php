<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One move of a client from one specialist to another: who moved her and when.
 *
 * @property int $id
 * @property int $client_id
 * @property int|null $from_id
 * @property int|null $to_id
 * @property int|null $moved_by_id
 * @property Carbon $created_at
 * @property-read User|null $from
 * @property-read User|null $to
 * @property-read User|null $movedBy
 */
class ClientSpecialistChange extends Model
{
    /**
     * @return BelongsTo<User, $this>
     */
    public function from(): BelongsTo
    {
        return $this->belongsTo(User::class, 'from_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function to(): BelongsTo
    {
        return $this->belongsTo(User::class, 'to_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function movedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'moved_by_id');
    }
}
