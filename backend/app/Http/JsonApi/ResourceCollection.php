<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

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
}
