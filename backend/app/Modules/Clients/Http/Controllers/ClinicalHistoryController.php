<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Http\JsonApi\ErrorDocument;
use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Http\Requests\SaveClinicalHistoryRequest;
use App\Modules\Clients\Http\Resources\ClinicalHistoryResource;
use App\Modules\Clients\Services\ClinicalHistoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ClinicalHistoryController
{
    public function __construct(private readonly ClinicalHistoryService $histories) {}

    public function show(Request $request, Client $client): ClinicalHistoryResource|JsonResponse
    {
        $history = $client->clinicalHistory;
        if ($history !== null) {
            return ClinicalHistoryResource::make($history->load('capturedBy'));
        }

        // JSON:API's empty primary data: the client exists, the history does not yet.
        return response()->json(['data' => null, 'links' => ['self' => $request->fullUrl()]], 200, ['Content-Type' => ErrorDocument::MEDIA_TYPE]);
    }

    /**
     * Saving is always the same act, the first time or the tenth: 200, never 201.
     */
    public function update(SaveClinicalHistoryRequest $request, Client $client): JsonResponse
    {
        /** @var User $capturer */
        $capturer = $request->user();
        $history = $request->completes()
            ? $this->histories->complete($client, $capturer, $request->answers(), $request->signature())
            : $this->histories->saveDraft($client, $request->answers());

        return ClinicalHistoryResource::make($history->load('capturedBy'))->response()->setStatusCode(200);
    }
}
