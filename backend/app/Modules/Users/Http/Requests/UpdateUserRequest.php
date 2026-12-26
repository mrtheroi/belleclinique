<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\User;
use App\Modules\Specialists\Enums\Area;
use App\Modules\Specialists\Services\SpecialistService;
use App\Modules\Users\Enums\Role;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

final class UpdateUserRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'users';
    }

    protected function resourceId(): string
    {
        $user = $this->route('user');

        return $user instanceof User ? (string) $user->id : '';
    }

    /**
     * @return array<string, list<string|ValidationRule|\Stringable|Closure>>
     */
    public function rules(): array
    {
        return [
            'role' => ['sometimes', Rule::enum(Role::class)],
            'is_active' => ['sometimes', 'boolean'],
            'specialist' => ['sometimes', 'nullable', 'array:areas,room'],
            'specialist.areas' => [Rule::requiredIf($this->givesProfile(...)), 'array'],
            'specialist.areas.*' => [Rule::enum(Area::class)],
            'specialist.room' => [Rule::requiredIf($this->givesProfile(...)), 'string', 'max:100'],
            'hand_over_to' => ['bail', 'nullable', 'string', function (string $attribute, string $value, Closure $fail): void {
                $to = app(SpecialistService::class)->find($value);
                if ($to === null || $to->is($this->target())) {
                    $fail('Elige a otra especialista.');
                }
            }],
        ];
    }

    /**
     * @return array<int, Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->removesProfile() && ! $this->has('hand_over_to') && $this->target()->patientsInCharge()->exists()) {
                $validator->errors()->add('hand_over_to', 'Elige quién se queda con sus pacientes.');
            }
            $staysSpecialistRole = $this->input('role', $this->target()->getRoleNames()->first()) === Role::Specialist->value;
            if ($this->removesProfile() && $staysSpecialistRole) {
                $validator->errors()->add('role', 'Elige su nuevo rol.');
            }
        }];
    }

    /** The specialist who takes her patients, or null to leave them with nobody. */
    public function handOverTo(): ?User
    {
        $id = $this->validated('hand_over_to');

        return is_string($id) ? app(SpecialistService::class)->find($id) : null;
    }

    private function removesProfile(): bool
    {
        return $this->has('specialist') && $this->input('specialist') === null;
    }

    private function target(): User
    {
        /** @var User */
        return $this->route('user');
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'role.enum' => 'Elige un rol.',
            'is_active.boolean' => 'Indica si tiene acceso.',
            'specialist.areas.required' => 'Marca al menos un área.',
            'specialist.areas.*' => 'Elige facial, inyectables o corporales.',
            'specialist.room.required' => 'Escribe su cabina o consultorio.',
            'specialist.room.max' => 'Escribe una cabina más corta.',
        ];
    }

    public function actor(): User
    {
        $actor = $this->user();
        if (! $actor instanceof User) {
            throw new \LogicException('Updating users requires an authenticated user.');
        }

        return $actor;
    }

    public function isActive(): ?bool
    {
        return $this->has('is_active') ? $this->boolean('is_active') : null;
    }

    /** Whether the request gives her a profile, even an empty one, rather than removing it. */
    private function givesProfile(): bool
    {
        return $this->has('specialist') && $this->input('specialist') !== null;
    }

    /** Whether the request says anything about her specialist profile. */
    public function touchesSpecialist(): bool
    {
        return $this->has('specialist');
    }

    /**
     * @return array{areas: list<string>, room: string}|null
     */
    public function specialist(): ?array
    {
        $profile = $this->validated('specialist');
        if (! is_array($profile)) {
            return null;
        }
        /** @var list<string> $areas */
        $areas = array_values(array_filter((array) ($profile['areas'] ?? []), 'is_string'));

        $room = $profile['room'] ?? '';

        return ['areas' => $areas, 'room' => is_string($room) ? trim($room) : ''];
    }

    public function role(): ?Role
    {
        return $this->has('role') ? Role::from($this->string('role')->toString()) : null;
    }
}
