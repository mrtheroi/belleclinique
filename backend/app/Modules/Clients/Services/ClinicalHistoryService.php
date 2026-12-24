<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use App\Models\ClinicalHistory;
use App\Models\User;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;

final class ClinicalHistoryService
{
    /**
     * Keeps the answers so far; a complete history goes back to «Captura en pausa», as in the design.
     *
     * @param  array<string, mixed>  $answers
     */
    public function saveDraft(Client $client, array $answers): ClinicalHistory
    {
        $history = $client->clinicalHistory()->firstOrNew();
        $history->status = ClinicalHistoryStatus::Draft;
        $history->answers = $answers;
        $history->signature = null;
        $history->completed_at = null;
        $history->capturedBy()->dissociate();
        $history->save();

        return $history;
    }

    /**
     * The client signed and confirmed the summary: «Capturada por» whoever captured it.
     *
     * @param  array<string, mixed>  $answers
     */
    public function complete(Client $client, User $capturer, array $answers, string $signature): ClinicalHistory
    {
        $history = $client->clinicalHistory()->firstOrNew();
        $history->status = ClinicalHistoryStatus::Complete;
        $history->answers = $answers;
        $history->signature = $signature;
        $history->completed_at = now();
        $history->capturedBy()->associate($capturer);
        $history->save();

        return $history;
    }
}
