<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Services;

use App\Models\Client;
use App\Models\ClientSpecialistChange;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class ClientSpecialistService
{
    /**
     * Puts the client in the charge of this specialist, or of nobody, and records the move.
     */
    public function move(Client $client, User $actor, ?User $specialist): ClientSpecialistChange
    {
        return DB::transaction(function () use ($client, $actor, $specialist): ClientSpecialistChange {
            // Read who has her now, locked, so two moves at once record one after the other.
            $client = Client::query()->lockForUpdate()->findOrFail($client->id);

            $change = new ClientSpecialistChange;
            $change->client_id = $client->id;
            $change->from_id = $client->specialist_id;
            $change->to_id = $specialist?->id;
            $change->moved_by_id = $actor->id;
            $change->save();

            $client->specialist_id = $specialist?->id;
            $client->save();

            return $change->load(['from', 'to', 'movedBy']);
        });
    }

    /**
     * Every move of the client, the latest first.
     *
     * @return Collection<int, ClientSpecialistChange>
     */
    public function changesOf(Client $client): Collection
    {
        return ClientSpecialistChange::query()->where('client_id', $client->id)
            ->with(['from', 'to', 'movedBy'])->latest()->orderByDesc('id')->get();
    }
}
