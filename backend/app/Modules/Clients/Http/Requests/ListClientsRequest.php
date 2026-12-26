<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\PagedRequest;
use App\Models\User;

final class ListClientsRequest extends PagedRequest
{
    /**
     * @return array<string, list<string>>
     */
    #[\Override]
    public function rules(): array
    {
        return [...parent::rules(), 'filter' => ['sometimes', 'array'], 'filter.search' => ['sometimes', 'nullable', 'string', 'max:100']];
    }

    /**
     * @return array<string, string>
     */
    #[\Override]
    public function messages(): array
    {
        return [...parent::messages(), 'filter' => 'Busca con filter[search].', 'filter.search' => 'Busca con menos de 100 letras.'];
    }

    public function viewer(): User
    {
        /** @var User */
        return $this->user();
    }

    public function search(): string
    {
        return trim($this->string('filter.search')->toString());
    }
}
