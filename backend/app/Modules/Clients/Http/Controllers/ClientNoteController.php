<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Http\Requests\CreateClientNoteRequest;
use App\Modules\Clients\Http\Resources\ClientNoteResource;
use App\Modules\Clients\Services\ClientNoteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ClientNoteController
{
    public function __construct(private readonly ClientNoteService $notes) {}

    public function index(Client $client): AnonymousResourceCollection
    {
        return ClientNoteResource::collection($this->notes->of($client));
    }

    public function store(CreateClientNoteRequest $request, Client $client): JsonResponse
    {
        /** @var User $author */
        $author = $request->user();

        return ClientNoteResource::make($this->notes->write($client, $author, $request->body()))->response()->setStatusCode(201);
    }
}
