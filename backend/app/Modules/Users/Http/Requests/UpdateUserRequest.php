<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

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
     * @return array<string, list<string|ValidationRule|\Stringable>>
     */
    public function rules(): array
    {
        return [
            'role' => ['sometimes', Rule::enum(Role::class)],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'role.enum' => 'Elige un rol.',
            'is_active.boolean' => 'Indica si tiene acceso.',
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

    public function role(): ?Role
    {
        return $this->has('role') ? Role::from($this->string('role')->toString()) : null;
    }
}
