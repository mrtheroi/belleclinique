<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\ClinicalHistory;
use Illuminate\Http\Request;

final class ClinicalHistoryResource extends Resource
{
    public function __construct(private readonly ClinicalHistory $history)
    {
        parent::__construct($history);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'clinical-histories';
    }

    /**
     * The signature itself stays on the server: the screens only need to know it is there.
     *
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'status' => $this->history->status->value,
            // Always a JSON object, also while nothing is answered yet.
            'answers' => $this->history->answers === [] ? new \stdClass : $this->history->answers,
            'signed' => $this->history->signature !== null,
            'captured_by' => $this->history->capturedBy?->name,
            'completed_on' => $this->history->completedOn(),
        ];
    }

    /**
     * @return array{self: string}
     */
    #[\Override]
    public function toLinks(Request $request): array
    {
        return ['self' => url('/api/clients/'.$this->history->client_id.'/clinical-history')];
    }
}
