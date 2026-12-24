<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;

/**
 * A form request whose body is a JSON:API document: the rules validate its attributes.
 */
abstract class DocumentRequest extends FormRequest
{
    /**
     * The query parameters JSON:API defines; any other one never reaches the attributes.
     */
    private const array QUERY_PARAMETERS = ['include', 'fields', 'sort', 'page', 'filter'];

    /**
     * The JSON:API type the document must have, such as "users".
     */
    abstract protected function resourceType(): string;

    /**
     * The id the document must carry when it changes an existing resource.
     */
    protected function resourceId(): ?string
    {
        return null;
    }

    protected function prepareForValidation(): void
    {
        $data = $this->input('data');

        if (! is_array($data) || ($data['type'] ?? null) !== $this->resourceType()) {
            throw ValidationException::withMessages(['data.type' => 'El documento debe ser de tipo «'.$this->resourceType().'».']);
        }

        $id = $this->resourceId();
        if ($id !== null && ($data['id'] ?? null) !== $id) {
            throw ValidationException::withMessages(['data.id' => 'El id del documento debe ser «'.$id.'».']);
        }

        $attributes = is_array($data['attributes'] ?? null) ? $data['attributes'] : [];

        $this->replace($attributes);
        $this->query->replace(array_intersect_key($this->query->all(), array_flip(self::QUERY_PARAMETERS)));
    }
}
