<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Enums\PhotoAngle;
use App\Modules\Clients\Enums\PhotoMoment;
use App\Modules\Clients\Http\Requests\SaveSessionPhotoRequest;
use App\Modules\Clients\Http\Resources\SessionPhotoResource;
use App\Modules\Clients\Services\SessionPhotoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class SessionPhotoController
{
    public function __construct(private readonly SessionPhotoService $photos) {}

    public function index(Client $client): AnonymousResourceCollection
    {
        return SessionPhotoResource::collection($this->photos->of($client));
    }

    public function update(SaveSessionPhotoRequest $request, Client $client, string $session, PhotoMoment $moment, PhotoAngle $angle): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        $photo = $this->photos->save($client, $request->treatmentSession(), $actor, $moment, $angle, $request->jpeg(), $request->replaces());

        return SessionPhotoResource::make($photo)->response()->setStatusCode(201);
    }
}
