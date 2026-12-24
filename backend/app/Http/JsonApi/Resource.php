<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

use Illuminate\Http\Resources\JsonApi\JsonApiResource;

/**
 * Base JSON:API resource of the app: every document links to itself.
 */
abstract class Resource extends JsonApiResource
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
     * @param  mixed  $resource
     */
    #[\Override]
    protected static function newCollection($resource): ResourceCollection
    {
        return new ResourceCollection($resource, static::class);
    }
}
