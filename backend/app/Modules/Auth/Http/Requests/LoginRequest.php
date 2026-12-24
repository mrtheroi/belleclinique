<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Requests;

use App\Http\JsonApi\DocumentRequest;

final class LoginRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'sessions';
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ];
    }

    public function email(): string
    {
        return $this->string('email')->toString();
    }

    public function password(): string
    {
        return $this->string('password')->toString();
    }
}
