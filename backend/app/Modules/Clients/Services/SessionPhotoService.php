<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Appointment;
use App\Models\Client;
use App\Models\SessionPhoto;
use App\Models\User;
use App\Modules\Clients\Enums\ConsentKind;
use App\Modules\Clients\Enums\PhotoAngle;
use App\Modules\Clients\Enums\PhotoMoment;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

/**
 * The photos of a patient's sessions. The files are private: they are only seen through links that expire.
 */
final class SessionPhotoService
{
    private const int LINK_MINUTES = 15;

    /**
     * @return Collection<int, SessionPhoto>
     */
    public function of(Client $client): Collection
    {
        return SessionPhoto::query()
            ->whereIn('appointment_id', $client->treatmentSessions()->select('id'))
            ->with('uploadedBy')
            ->orderBy('id')
            ->get();
    }

    public static function link(SessionPhoto $photo): string
    {
        return Storage::disk('s3')->temporaryUrl($photo->path, now()->addMinutes(self::LINK_MINUTES));
    }

    /**
     * Adds a photo, or replaces the one the person had in front of them, which also takes records.update. The session
     * is locked, so of two people saving the same photo at once the second finds out.
     *
     * @param  string  $jpeg  the bytes of the image
     * @param  string|null  $replaces  the id of the photo it takes the place of
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function save(Client $client, Appointment $session, User $actor, PhotoMoment $moment, PhotoAngle $angle, string $jpeg, ?string $replaces): SessionPhoto
    {
        if (! $client->consents()->where('kind', ConsentKind::Photos)->exists()) {
            throw ValidationException::withMessages(['consent' => 'Falta que el paciente firme el consentimiento de fotografías.']);
        }

        // Stored before it is recorded: a row never points to a file that is not there.
        $path = "session-photos/{$session->id}/".Str::uuid().'.jpg';
        $oldPath = null;

        try {
            // Laravel Cloud sets the disk up so that a failure only answers false, whatever config/filesystems.php says.
            throw_unless($this->storage()->put($path, $jpeg), RuntimeException::class, 'The photo could not be stored.');

            $photo = DB::transaction(function () use ($session, $actor, $moment, $angle, $path, $replaces, &$oldPath): SessionPhoto {
                Appointment::query()->lockForNoKeyUpdate()->findOrFail($session->id);
                $current = SessionPhoto::query()->where(['appointment_id' => $session->id, 'moment' => $moment, 'angle' => $angle])->first();
                if (($current === null ? null : (string) $current->id) !== $replaces) {
                    throw ValidationException::withMessages(['replaces' => 'Alguien más cambió esta foto mientras tanto. Revísala antes de reemplazarla.']);
                }
                if ($current !== null && ! $actor->can('records.update')) {
                    throw new AuthorizationException;
                }
                // Kept outside: if it is recorded and the answer is lost, nothing else says which file was replaced.
                $oldPath = $current?->path;
                $current?->delete();

                $photo = new SessionPhoto;
                $photo->appointment_id = $session->id;
                $photo->moment = $moment;
                $photo->angle = $angle;
                $photo->path = $path;
                $photo->uploadedBy()->associate($actor);
                $photo->save();

                return $photo;
            });
        } catch (Throwable $exception) {
            $this->discard($path);

            throw $exception;
        } finally {
            if ($oldPath !== null) {
                $this->discard($oldPath);
            }
        }

        return $photo;
    }

    /**
     * Deletes a file unless a photo points to it, as when it was recorded and only the answer of the database was lost.
     * What the person asked for is already settled, so a failure is only reported.
     */
    private function discard(string $path): void
    {
        rescue(function () use ($path): void {
            if (SessionPhoto::query()->where('path', $path)->exists()) {
                return;
            }
            throw_unless($this->storage()->delete($path), RuntimeException::class, "The photo file could not be deleted: $path");
        });
    }

    private function storage(): Filesystem
    {
        return Storage::disk('s3');
    }
}
