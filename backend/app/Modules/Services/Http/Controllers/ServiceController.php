<?php

declare(strict_types=1);

namespace App\Modules\Services\Http\Controllers;

use App\Models\Service;
use App\Modules\Services\Http\Requests\CreateServiceRequest;
use App\Modules\Services\Http\Requests\UpdateServiceRequest;
use App\Modules\Services\Http\Resources\ServiceResource;
use App\Modules\Services\Services\ServiceCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ServiceController
{
    public function __construct(private readonly ServiceCatalogService $services) {}

    public function index(): AnonymousResourceCollection
    {
        return ServiceResource::collection($this->services->list());
    }

    public function store(CreateServiceRequest $request): JsonResponse
    {
        return ServiceResource::make($this->services->add($request->service()))->response()->setStatusCode(201);
    }

    public function update(UpdateServiceRequest $request, Service $service): ServiceResource
    {
        return ServiceResource::make($this->services->correct($service, $request->changes()));
    }
}
