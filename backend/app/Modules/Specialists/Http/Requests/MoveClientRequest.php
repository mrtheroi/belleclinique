<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;

final class MoveClientRequest extends DocumentRequest
{
    #[\Override]
    protected function resourceType(): string
    {
        return 'specialist-changes';
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'specialist_id' => ['present', 'nullable', 'string', 'exists:specialists,user_id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    #[\Override]
    public function messages(): array
    {
        return [
            'specialist_id.present' => 'Elige a la especialista.',
            'specialist_id.string' => 'Elige a la especialista.',
            'specialist_id.exists' => 'Elige a alguien que sea especialista.',
        ];
    }

    public function actor(): User
    {
        /** @var User */
        return $this->user();
    }

    /** The specialist who takes the client, or null to leave her with nobody. */
    public function specialist(): ?User
    {
        $id = $this->validated('specialist_id');

        return is_string($id) ? User::query()->findOrFail((int) $id) : null;
    }
}
