<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Client;
use Illuminate\Http\Request;

final class ClientResource extends Resource
{
    public function __construct(private readonly Client $client)
    {
        parent::__construct($client);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'clients';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'name' => $this->client->name,
            'birth_date' => $this->client->birth_date->toDateString(),
            'marital_status' => $this->client->marital_status->value,
            'occupation' => $this->client->occupation,
            'language' => $this->client->language,
            'religion' => $this->client->religion,
            'address' => $this->client->address,
            'allergies' => $this->client->allergies,
            'phone' => $this->client->phone,
            'email' => $this->client->email,
            'age' => $this->client->age(),
            'registered_on' => $this->client->created_at->toDateString(),
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/clients/'.$this->client->id)];
    }
}
