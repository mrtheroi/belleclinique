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
            'sex' => $this->client->sex?->value,
            'birth_date' => $this->client->birth_date?->toDateString(),
            'marital_status' => $this->client->marital_status?->value,
            'occupation' => $this->client->occupation,
            'language' => $this->client->language,
            'religion' => $this->client->religion,
            'address' => $this->client->address,
            // Clinical: only people who can see the clinical records get them.
            ...($request->user()?->can('records.view') === true ? [
                'has_allergies' => $this->client->has_allergies,
                'allergies' => $this->client->allergies,
                'clinical_history_status' => $this->client->clinicalHistory?->status->value,
                'photos_consent_signed' => $this->client->photos_consent_signed,
            ] : []),
            'phone' => $this->client->phone,
            'email' => $this->client->email,
            'age' => $this->client->age(),
            'registered_on' => $this->client->registeredOn(),
            'visits_count' => $this->client->visits_count,
            'last_visit_on' => $this->client->visits_max_date?->toDateString(),
            'specialist' => $this->client->specialist === null
                ? null
                : ['id' => (string) $this->client->specialist->id, 'name' => $this->client->specialist->name],
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => route('clients.show', $this->client)];
    }
}
