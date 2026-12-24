<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\ClientNoteFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * An evolution note on a client's file: what was done, how they reacted and what comes next.
 *
 * @property int $id
 * @property int $client_id
 * @property int $author_id
 * @property string $body
 * @property Carbon $created_at
 * @property-read User $author
 */
#[Fillable(['body'])]
class ClientNote extends Model
{
    /** @use HasFactory<ClientNoteFactory> */
    use HasFactory;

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
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * The day it was written on the clinic's calendar.
     */
    public function writtenOn(): string
    {
        return $this->created_at->copy()->setTimezone(Client::clinicTimezone())->toDateString();
    }
}
