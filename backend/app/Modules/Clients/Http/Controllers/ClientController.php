<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Modules\Clients\Http\Requests\CreateClientRequest;
use App\Modules\Clients\Http\Resources\ClientResource;
use App\Modules\Clients\Services\ClientService;
use Illuminate\Http\JsonResponse;

final class ClientController
{
    public function __construct(private readonly ClientService $clients) {}

    public function store(CreateClientRequest $request): JsonResponse
    {
        return ClientResource::make($this->clients->register($request->personalData()))->response()->setStatusCode(201);
    }
}
