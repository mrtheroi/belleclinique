<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;

final class ClientService
{
    /**
     * @param  array<string, string>  $personalData
     */
    public function register(array $personalData): Client
    {
        return Client::query()->create($personalData);
    }
}
