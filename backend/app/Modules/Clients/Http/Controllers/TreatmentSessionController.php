<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Http\Requests\SaveTreatmentSessionRequest;
use App\Modules\Clients\Http\Resources\TreatmentSessionResource;
use App\Modules\Clients\Services\TreatmentSessionService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class TreatmentSessionController
{
    public function __construct(private readonly TreatmentSessionService $sessions) {}

    public function index(Client $client): AnonymousResourceCollection
    {
        return TreatmentSessionResource::collection($this->sessions->of($client));
    }

    public function update(SaveTreatmentSessionRequest $request, Client $client): TreatmentSessionResource
    {
        /** @var User $actor */
        $actor = $request->user();

        return TreatmentSessionResource::make($this->sessions->record($request->treatmentSession(), $actor, $request->record(), $request->revision()));
    }
}
