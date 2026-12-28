<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use App\Models\Consent;
use App\Models\User;
use App\Modules\Clients\Consents\ConsentText;
use App\Modules\Clients\Enums\ConsentKind;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class ConsentService
{
    /**
     * @return Collection<int, Consent>
     */
    public function of(Client $client): Collection
    {
        // Without the text and the drawing, which only the open consent shows.
        return $client->consents()
            ->select(['id', 'client_id', 'kind', 'title', 'captured_by_id', 'signed_at'])
            ->with('capturedBy')
            ->orderByDesc('signed_at')->orderByDesc('id')
            ->get();
    }

    /**
     * Keeps what was signed. The same drawing under the same text is the same consent sent again, as after losing
     * the answer: it is kept once.
     */
    public function sign(Client $client, User $capturer, ConsentKind $kind, ConsentText $text, string $signature): Consent
    {
        return DB::transaction(function () use ($client, $capturer, $kind, $text, $signature): Consent {
            Client::query()->lockForNoKeyUpdate()->findOrFail($client->id);
            $signed = $client->consents()->where('text', $text->text)->where('signature', $signature)->first();
            if ($signed !== null) {
                return $signed;
            }

            $consent = new Consent;
            $consent->client_id = $client->id;
            $consent->kind = $kind;
            $consent->title = $text->title;
            $consent->text = $text->text;
            $consent->signature = $signature;
            // The day the text carries, even if midnight passed since.
            $consent->signed_at = $text->writtenAt;
            $consent->capturedBy()->associate($capturer);
            $consent->save();

            return $consent;
        });
    }
}
