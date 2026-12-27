<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Services;

use App\Models\Specialist;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class SpecialistService
{
    public function __construct(private readonly ClientSpecialistService $patients) {}

    /**
     * She stops being a specialist: each patient in her charge goes to whoever takes them, or to nobody.
     */
    public function stop(User $user, User $actor, ?User $handOverTo): void
    {
        DB::transaction(function () use ($user, $actor, $handOverTo): void {
            foreach ($user->patientsInCharge()->get() as $patient) {
                $this->patients->move($patient, $actor, $handOverTo);
            }
            $user->specialist()->delete();
        });
    }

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

    /**
     * Everyone with access who attends clients, by name.
     *
     * @return Collection<int, User>
     */
    public function list(): Collection
    {
        return $this->offered()->withCount('patientsInCharge')->orderBy('name')->orderBy('id')->get();
    }

    /** How many people have a specialist profile, with access or not. */
    public function count(): int
    {
        return Specialist::query()->count();
    }

    /** The specialist with this id, when she can take clients. */
    public function find(string $id): ?User
    {
        return ctype_digit($id) ? $this->offered()->find((int) $id) : null;
    }

    /**
     * @return Builder<User>
     */
    private function offered(): Builder
    {
        return User::query()->where('is_active', true)->whereHas('specialist')->with('specialist');
    }
}
