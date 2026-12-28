<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Models\Client;
use App\Modules\Clients\Http\Requests\CreateClientRequest;
use App\Modules\Clients\Http\Requests\ListClientsRequest;
use App\Modules\Clients\Http\Requests\UpdateClientRequest;
use App\Modules\Clients\Http\Resources\ClientResource;
use App\Modules\Clients\Services\ClientService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ClientController
{
    public function __construct(private readonly ClientService $clients) {}

    public function index(ListClientsRequest $request): AnonymousResourceCollection
    {
        return ClientResource::collection($this->clients->list(
            $request->viewer(), $request->pageNumber(), $request->pageSize(), $request->search(), $request->onlyIncompleteHistories(),
        ));
    }

    public function show(Client $client): ClientResource
    {
        return ClientResource::make($this->clients->withSummary($client));
    }

    public function store(CreateClientRequest $request): JsonResponse
    {
        return ClientResource::make($this->clients->register($request->personalData()))->response()->setStatusCode(201);
    }

    public function update(UpdateClientRequest $request, Client $client): ClientResource
    {
        return ClientResource::make($this->clients->correct($client, $request->personalData()));
    }
}
