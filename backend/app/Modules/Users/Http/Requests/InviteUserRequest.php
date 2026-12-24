<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\User;
use App\Modules\Users\Enums\Role;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

final class InviteUserRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'users';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower($this->string('email')->trim()->toString())]);
        }
    }

    /**
     * @return array<string, list<string|ValidationRule|Closure|\Stringable>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'bail',
                'required',
                'string',
                'email',
                'max:255',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (User::query()->whereRaw('lower(email) = ?', [$value])->exists()) {
                        $fail('Ese correo ya tiene una cuenta.');
                    }
                },
            ],
            'role' => ['required', Rule::enum(Role::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Escribe su nombre.',
            'name.string' => 'Escribe su nombre.',
            'name.max' => 'Escribe su nombre.',
            'email.required' => 'Escribe un correo válido.',
            'email.string' => 'Escribe un correo válido.',
            'email.email' => 'Escribe un correo válido.',
            'email.max' => 'Escribe un correo válido.',
            'role.required' => 'Elige un rol.',
            'role.enum' => 'Elige un rol.',
        ];
    }

    public function name(): string
    {
        return $this->string('name')->toString();
    }

    public function email(): string
    {
        return $this->string('email')->toString();
    }

    public function role(): Role
    {
        return Role::from($this->string('role')->toString());
    }
}
