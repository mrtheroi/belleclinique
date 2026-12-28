<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\Consent;
use Illuminate\Http\Request;

final class ConsentResource extends Resource
{
    public function __construct(private readonly Consent $consent)
    {
        parent::__construct($consent);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'consents';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'kind' => $this->consent->kind->value,
            'title' => $this->consent->title,
            'signed_on' => $this->consent->signedOn(),
            'captured_by_name' => $this->consent->capturedBy->name,
            // The list leaves these out.
            ...($this->consent->hasAttribute('text') ? ['text' => $this->consent->text, 'signature' => $this->consent->signature] : []),
        ];
    }
}
