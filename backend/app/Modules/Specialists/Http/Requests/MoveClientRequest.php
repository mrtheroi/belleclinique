<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Models\User;
use App\Modules\Specialists\Services\SpecialistService;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

final class MoveClientRequest extends DocumentRequest
{
    /** A specialist changes this only for the patients in her charge. */
    public function authorize(): bool
    {
        $client = $this->route('client');
        $user = $this->user();

        return ! $client instanceof Client || ! $user instanceof User || $client->isManagedBy($user);
    }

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
            'specialist_id' => ['bail', 'present', 'nullable', 'string', function (string $attribute, string $value, Closure $fail): void {
                if ($this->specialists()->find($value) === null) {
                    $fail('Elige a alguien que sea especialista.');
                }
            }],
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

        return is_string($id) ? $this->specialists()->find($id) : null;
    }

    private function specialists(): SpecialistService
    {
        return app(SpecialistService::class);
    }
}
