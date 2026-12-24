<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\ClientNote;
use Illuminate\Http\Request;

final class ClientNoteResource extends Resource
{
    public function __construct(private readonly ClientNote $note)
    {
        parent::__construct($note);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'client-notes';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'body' => $this->note->body,
            'author_name' => $this->note->author->name,
            'written_on' => $this->note->writtenOn(),
        ];
    }
}
