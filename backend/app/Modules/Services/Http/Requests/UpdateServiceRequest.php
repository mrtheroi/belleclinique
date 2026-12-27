<?php

declare(strict_types=1);

namespace App\Modules\Services\Http\Requests;

use App\Models\Service;

/**
 * Corrects a service: the same fields, rules and messages as adding one, each one optional, and switches it off or on.
 */
final class UpdateServiceRequest extends CreateServiceRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    #[\Override]
    public function rules(): array
    {
        return [
            ...array_map(fn (array $rules): array => ['sometimes', ...$rules], parent::rules()),
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    #[\Override]
    public function messages(): array
    {
        return [...parent::messages(), 'is_active' => 'Elige si se ofrece o no.'];
    }

    /**
     * Only what was sent: switching a service off sends nothing else.
     *
     * @return array<string, mixed>
     */
    public function changes(): array
    {
        $sent = $this->validated();
        $changes = array_intersect_key($this->service(), $sent);
        if (array_key_exists('price', $sent)) {
            $changes['price_cents'] = $this->service()['price_cents'];
        }
        if (array_key_exists('is_active', $sent)) {
            $changes['is_active'] = $this->boolean('is_active');
        }

        return $changes;
    }

    protected function resourceId(): string
    {
        return (string) $this->correctedService()?->id;
    }

    protected function correctedService(): ?Service
    {
        $service = $this->route('service');

        return $service instanceof Service ? $service : null;
    }
}
