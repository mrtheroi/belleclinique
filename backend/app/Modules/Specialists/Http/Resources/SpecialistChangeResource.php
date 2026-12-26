<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\ClientSpecialistChange;
use Illuminate\Http\Request;

final class SpecialistChangeResource extends Resource
{
    public function __construct(private readonly ClientSpecialistChange $change)
    {
        parent::__construct($change);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'specialist-changes';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'from_name' => $this->change->from?->name,
            'to_name' => $this->change->to?->name,
            'moved_by_name' => $this->change->movedBy?->name,
            'moved_at' => $this->change->created_at->toIso8601String(),
        ];
    }
}
