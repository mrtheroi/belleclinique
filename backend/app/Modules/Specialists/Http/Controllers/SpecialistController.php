<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Controllers;

use App\Modules\Specialists\Http\Resources\SpecialistResource;
use App\Modules\Specialists\Services\SpecialistService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class SpecialistController
{
    public function __construct(private readonly SpecialistService $specialists) {}

    public function index(): AnonymousResourceCollection
    {
        return SpecialistResource::collection($this->specialists->list());
    }
}
