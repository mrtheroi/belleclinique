<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Appointment;
use App\Models\Client;
use App\Models\TreatmentRecord;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The sessions of a patient, with what was applied in each.
 */
final class TreatmentSessionService
{
    public const string SAVED_MEANWHILE = 'Alguien más guardó esta sesión mientras la capturabas. Ciérrala y revisa lo que anotó.';

    /**
     * @return Collection<int, Appointment>
     */
    public function of(Client $client): Collection
    {
        return $client->treatmentSessions()
            ->with(['service', 'specialist', 'treatmentRecord'])
            ->orderByDesc('date')->orderByDesc('starts_at')->orderByDesc('id')
            ->get();
    }

    /**
     * Captures what was applied, or corrects it when it was captured before, which also takes records.update. The
     * session is locked and read again, so of two people saving it at once the second finds out instead of writing
     * over the first.
     *
     * @param  array{lot: string|null, dose: string|null, note: string|null}  $record
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function record(Appointment $session, User $actor, array $record, int $seenRevision): Appointment
    {
        return DB::transaction(function () use ($session, $actor, $record, $seenRevision): Appointment {
            $session = Appointment::query()->lockForNoKeyUpdate()->findOrFail($session->id);
            $captured = $session->treatmentRecord;
            if (($captured->revision ?? 0) !== $seenRevision) {
                throw ValidationException::withMessages(['revision' => self::SAVED_MEANWHILE]);
            }
            if ($captured !== null && ! $actor->can('records.update')) {
                throw new AuthorizationException;
            }

            $captured ??= new TreatmentRecord;
            $captured->appointment_id = $session->id;
            $captured->revision = $seenRevision + 1;
            $captured->fill($record)->recordedBy()->associate($actor);
            $captured->save();

            return $session->load(['service', 'specialist', 'treatmentRecord']);
        });
    }
}
