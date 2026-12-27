<?php

declare(strict_types=1);

namespace App\Modules\Services\Services;

use App\Models\Service;
use Illuminate\Database\Eloquent\Collection;

final class ServiceCatalogService
{
    /**
     * Every service, offered or not, by name.
     *
     * @return Collection<int, Service>
     */
    public function list(): Collection
    {
        return Service::query()->orderBy('search_name')->orderBy('id')->get();
    }

    /**
     * @param  array{name: string, area: string, duration_minutes: int, price_cents: int}  $service
     */
    public function add(array $service): Service
    {
        return Service::query()->create($service);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    public function correct(Service $service, array $changes): Service
    {
        $service->update($changes);

        return $service;
    }
}
