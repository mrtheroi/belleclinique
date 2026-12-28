<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Resources;

use App\Http\JsonApi\Resource;
use App\Models\SessionPhoto;
use App\Modules\Clients\Services\SessionPhotoService;
use Illuminate\Http\Request;

final class SessionPhotoResource extends Resource
{
    public function __construct(private readonly SessionPhoto $photo)
    {
        parent::__construct($photo);
    }

    #[\Override]
    public function toType(Request $request): string
    {
        return 'session-photos';
    }

    /**
     * @return array<string, mixed>
     */
    #[\Override]
    public function toAttributes(Request $request): array
    {
        return [
            'session_id' => (string) $this->photo->appointment_id,
            'moment' => $this->photo->moment->value,
            'angle' => $this->photo->angle->value,
            'uploaded_by_name' => $this->photo->uploadedBy->name,
            'url' => SessionPhotoService::link($this->photo),
        ];
    }
}
