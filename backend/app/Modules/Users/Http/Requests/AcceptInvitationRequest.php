<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Requests;

use App\Http\JsonApi\DocumentRequest;

final class AcceptInvitationRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'invitations';
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'password.required' => 'Usa al menos 8 caracteres.',
            'password.string' => 'Usa al menos 8 caracteres.',
            'password.min' => 'Usa al menos 8 caracteres.',
            'password.confirmed' => 'Las contraseñas no coinciden.',
        ];
    }

    public function email(): string
    {
        return $this->string('email')->toString();
    }

    public function token(): string
    {
        return $this->string('token')->toString();
    }

    public function password(): string
    {
        return $this->string('password')->toString();
    }
}
