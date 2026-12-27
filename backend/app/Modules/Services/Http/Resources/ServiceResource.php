<?php

declare(strict_types=1);

namespace App\Modules\Services\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Service;
use Illuminate\Http\Request;

final class ServiceResource extends Resource
{
    public function __construct(private readonly Service $service)
    {
        parent::__construct($service);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'services';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'name' => $this->service->name,
            'area' => $this->service->area,
            'duration_minutes' => $this->service->duration_minutes,
            // Pesos, as the clinic writes them: 950 or 900.5.
            'price' => $this->service->price_cents % 100 === 0
                ? intdiv($this->service->price_cents, 100)
                : $this->service->price_cents / 100,
            'is_active' => $this->service->is_active,
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/services/'.$this->service->id)];
    }
}
