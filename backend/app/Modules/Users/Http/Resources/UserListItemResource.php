<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\User;
use App\Modules\Permissions\Http\Resources\RoleResource;
use Illuminate\Http\Request;

final class UserListItemResource extends Resource
{
    public function __construct(private readonly User $user)
    {
        parent::__construct($user);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'users';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'name' => $this->user->name,
            'email' => $this->user->email,
            'status' => $this->status(),
            // Access on its own: a pending invitation can be suspended too.
            'is_active' => $this->user->is_active,
            'last_login_at' => $this->user->last_login_at?->toIso8601String(),
            'specialist' => $this->user->specialist === null
                ? null
                : [
                    'areas' => $this->user->specialist->orderedAreas(),
                    'room' => $this->user->specialist->room,
                    'patients' => $this->patientsInCharge(),
                ],
        ];
    }

    /**
     * @return array<string, class-string>
     */
    #[\Override]
    public function toRelationships(Request $request): array
    {
        return ['roles' => RoleResource::class];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => route('users.show', $this->user)];
    }

    private function status(): string
    {
        if ($this->user->password === null) {
            return 'invited';
        }

        return $this->user->is_active ? 'active' : 'inactive';
    }

    /** Uses the count loaded with the user when there is one, so a list costs no query per row. */
    private function patientsInCharge(): int
    {
        $loaded = $this->user->getAttribute('patients_in_charge_count');

        return is_numeric($loaded) ? (int) $loaded : $this->user->patientsInCharge()->count();
    }
}
