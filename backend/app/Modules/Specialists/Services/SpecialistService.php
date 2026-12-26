<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Services;

use App\Models\Specialist;
use App\Models\User;

final class SpecialistService
{
    /**
     * Makes the user a specialist with these areas and room, or stops it when no profile is given.
     *
     * @param  array{areas: list<string>, room: string}|null  $profile
     */
    public function assign(User $user, ?array $profile): void
    {
        if ($profile === null) {
            $user->specialist()->delete();

            return;
        }

        $user->specialist()->updateOrCreate([], ['areas' => array_values(array_unique($profile['areas'])), 'room' => $profile['room']]);
    }
}
