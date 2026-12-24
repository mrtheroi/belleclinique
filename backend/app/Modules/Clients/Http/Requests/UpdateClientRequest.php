<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Models\Client;

/**
 * Corrects the personal data of a client: the same fields, rules and messages as registering one.
 */
final class UpdateClientRequest extends CreateClientRequest
{
    protected function resourceId(): string
    {
        $client = $this->route('client');

        return $client instanceof Client ? (string) $client->id : '';
    }
}
