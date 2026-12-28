<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\PagedRequest;
use App\Models\User;

final class ListClientsRequest extends PagedRequest
{
    /**
     * How far a history went is clinical: only people who can see the records may ask for it.
     */
    public function authorize(): bool
    {
        return ! $this->onlyIncompleteHistories() || $this->viewer()->can('records.view');
    }

    /**
     * @return array<string, list<string>>
     */
    #[\Override]
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'filter' => ['sometimes', 'array'],
            'filter.search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'filter.clinical_history' => ['sometimes', 'in:incomplete'],
        ];
    }

    /**
     * @return array<string, string>
     */
    #[\Override]
    public function messages(): array
    {
        return [...parent::messages(), 'filter' => 'Busca con filter[search].', 'filter.search' => 'Busca con menos de 100 letras.', 'filter.clinical_history' => 'Usa filter[clinical_history]=incomplete.'];
    }

    public function viewer(): User
    {
        /** @var User */
        return $this->user();
    }

    public function onlyIncompleteHistories(): bool
    {
        return $this->input('filter.clinical_history') === 'incomplete';
    }

    public function search(): string
    {
        return trim($this->string('filter.search')->toString());
    }
}
