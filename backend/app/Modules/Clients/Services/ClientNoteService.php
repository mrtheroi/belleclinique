<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use App\Models\ClientNote;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

final class ClientNoteService
{
    /**
     * @return Collection<int, ClientNote>
     */
    public function of(Client $client): Collection
    {
        return ClientNote::query()->whereBelongsTo($client)->with('author')->latest()->orderByDesc('id')->get();
    }

    public function write(Client $client, User $author, string $body): ClientNote
    {
        $note = new ClientNote(['body' => $body]);
        $note->client()->associate($client);
        $note->author()->associate($author);
        $note->save();

        return $note;
    }
}
