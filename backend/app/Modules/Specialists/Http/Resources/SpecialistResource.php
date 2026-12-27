<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Specialist;
use App\Models\User;
use Illuminate\Http\Request;

/** A specialist, identified by her user so her moves outlive her profile. */
final class SpecialistResource extends Resource
{
    public function __construct(private readonly User $user)
    {
        parent::__construct($user);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'specialists';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        /** @var Specialist $profile */
        $profile = $this->user->specialist;

        return [
            'name' => $this->user->name,
            'areas' => $profile->orderedAreas(),
            'room' => $profile->room,
            'patients' => $this->patientsInCharge(),
        ];
    }

    /** Uses the count loaded with the list when there is one, so a list costs no query per row. */
    private function patientsInCharge(): int
    {
        $loaded = $this->user->getAttribute('patients_in_charge_count');

        return is_numeric($loaded) ? (int) $loaded : $this->user->patientsInCharge()->count();
    }
}
