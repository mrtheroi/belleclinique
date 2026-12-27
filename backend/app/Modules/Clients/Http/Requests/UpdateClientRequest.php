<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Models\Client;
use App\Models\User;

/**
 * Corrects the personal data of a client: the same fields, rules and messages as registering one.
 */
final class UpdateClientRequest extends CreateClientRequest
{
    /** A specialist changes this only for the patients in her charge. */
    public function authorize(): bool
    {
        $client = $this->route('client');
        $user = $this->user();

        return ! $client instanceof Client || ! $user instanceof User || $client->isManagedBy($user);
    }

    protected function resourceId(): string
    {
        return (string) $this->correctedClient()?->id;
    }

    protected function correctedClient(): ?Client
    {
        $client = $this->route('client');

        return $client instanceof Client ? $client : null;
    }
}
