<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

use Illuminate\Foundation\Http\FormRequest;

/**
 * A list request paged the JSON:API way: page[number] and page[size], 25 per page by default.
 */
abstract class PagedRequest extends FormRequest
{
    public const int DEFAULT_PAGE_SIZE = 25;

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'array'],
            'page.number' => ['sometimes', 'integer', 'min:1'],
            'page.size' => ['sometimes', 'integer', 'between:1,100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'page.array' => 'Indica la página con page[number] y page[size].',
            'page.number.integer' => 'El número de página debe ser 1 o mayor.',
            'page.number.min' => 'El número de página debe ser 1 o mayor.',
            'page.size.integer' => 'El tamaño de página debe estar entre 1 y 100.',
            'page.size.between' => 'El tamaño de página debe estar entre 1 y 100.',
        ];
    }

    public function pageNumber(): int
    {
        return $this->integer('page.number', 1);
    }

    public function pageSize(): int
    {
        return $this->integer('page.size', self::DEFAULT_PAGE_SIZE);
    }
}
