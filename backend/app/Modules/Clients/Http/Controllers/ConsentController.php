<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Controllers;

use App\Http\JsonApi\ErrorDocument;
use App\Models\Client;
use App\Modules\Clients\Http\Requests\PreviewConsentRequest;
use App\Modules\Clients\Http\Requests\SignConsentRequest;
use App\Modules\Clients\Http\Resources\ConsentResource;
use App\Modules\Clients\Services\ConsentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class ConsentController
{
    public function __construct(private readonly ConsentService $consents) {}

    public function index(Client $client): AnonymousResourceCollection
    {
        return ConsentResource::collection($this->consents->of($client));
    }

    public function show(Client $client, string $consent): ConsentResource
    {
        return ConsentResource::make($client->consents()->with('capturedBy')->where('id', $consent)->firstOrFail());
    }

    /**
     * The text to read before signing. Nothing is saved, so its id is the text's own hash.
     */
    public function preview(PreviewConsentRequest $request, Client $client): JsonResponse
    {
        $text = $request->consentText();

        return response()->json(['data' => [
            'type' => 'consent-previews',
            'id' => $text->hash(),
            'attributes' => ['title' => $text->title, 'text' => $text->text, 'text_hash' => $text->hash()],
        ]], 200, ['Content-Type' => ErrorDocument::MEDIA_TYPE]);
    }

    public function store(SignConsentRequest $request, Client $client): JsonResponse
    {
        $consent = $this->consents->sign($client, $request->capturer(), $request->kind(), $request->consentText(), $request->signature());

        return ConsentResource::make($consent->load('capturedBy'))->response()->setStatusCode(201);
    }
}
