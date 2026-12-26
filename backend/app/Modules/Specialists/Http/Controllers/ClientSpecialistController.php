<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Controllers;

use App\Models\Client;
use App\Modules\Specialists\Http\Requests\MoveClientRequest;
use App\Modules\Specialists\Http\Resources\SpecialistChangeResource;
use App\Modules\Specialists\Services\ClientSpecialistService;
use Illuminate\Http\JsonResponse;

final class ClientSpecialistController
{
    public function __construct(private readonly ClientSpecialistService $specialists) {}

    public function store(MoveClientRequest $request, Client $client): JsonResponse
    {
        return SpecialistChangeResource::make($this->specialists->move($client, $request->actor(), $request->specialist()))
            ->response()->setStatusCode(201);
    }
}
