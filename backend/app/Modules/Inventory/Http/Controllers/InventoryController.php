<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Controllers;

use App\Models\InventoryItem;
use App\Models\User;
use App\Modules\Inventory\Enums\MovementDirection;
use App\Modules\Inventory\Http\Requests\CreateInventoryItemRequest;
use App\Modules\Inventory\Http\Requests\RegisterMovementRequest;
use App\Modules\Inventory\Http\Requests\UpdateInventoryItemRequest;
use App\Modules\Inventory\Http\Resources\InventoryItemResource;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class InventoryController
{
    public function __construct(private readonly InventoryService $inventory) {}

    public function index(): AnonymousResourceCollection
    {
        return InventoryItemResource::collection($this->inventory->list());
    }

    public function store(CreateInventoryItemRequest $request): JsonResponse
    {
        return InventoryItemResource::make($this->inventory->add($request->validated()))->response()->setStatusCode(201);
    }

    public function update(UpdateInventoryItemRequest $request, InventoryItem $item): InventoryItemResource
    {
        return InventoryItemResource::make($this->inventory->correct($item, $request->validated()));
    }

    /**
     * Answers with the article as it is left, which is what the screen shows.
     */
    public function move(RegisterMovementRequest $request, InventoryItem $item): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        $quantity = $request->integer('quantity');
        $revision = $request->integer('revision');
        $moved = match ($request->direction()) {
            MovementDirection::In => $this->inventory->takeIn($item, $actor, $request->reason(), $quantity, $revision, $request->lot(), $request->expiresOn()),
            MovementDirection::Out => $this->inventory->takeOut($item, $actor, $request->reason(), $quantity, $revision, $request->integer('lot_id')),
        };

        return InventoryItemResource::make($moved)->response()->setStatusCode(201);
    }
}
