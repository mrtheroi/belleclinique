<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\JsonApi\AnonymousResourceCollection;

/**
 * A JSON:API collection document that links to itself.
 */
final class ResourceCollection extends AnonymousResourceCollection
{
    /**
     * @return array<array-key, mixed>
     */
    #[\Override]
    public function with($request)
    {
        return [...parent::with($request), 'links' => ['self' => $request->fullUrl()]];
    }

    /**
     * JSON:API pagination: page links plus the page description under meta.page.
     *
     * @param  array<string, mixed>  $paginated
     * @param  array{links: array<string, mixed>, meta: array<string, mixed>}  $default
     * @return array{links: array<string, mixed>, meta: array{page: array<string, mixed>}}
     */
    public function paginationInformation(Request $request, array $paginated, array $default): array
    {
        return [
            'links' => $default['links'],
            'meta' => ['page' => [
                'current_page' => $paginated['current_page'],
                'per_page' => $paginated['per_page'],
                'from' => $paginated['from'],
                'to' => $paginated['to'],
                'total' => $paginated['total'],
                'last_page' => $paginated['last_page'],
            ]],
        ];
    }
}
