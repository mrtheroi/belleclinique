<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Controllers;

use App\Models\CashRegister;
use App\Models\User;
use App\Modules\Sales\Http\Requests\CloseRegisterRequest;
use App\Modules\Sales\Http\Requests\OpenRegisterRequest;
use App\Modules\Sales\Http\Resources\CashRegisterResource;
use App\Modules\Sales\Services\CashRegisterService;
use Illuminate\Http\JsonResponse;

final class CashRegisterController
{
    public function __construct(private readonly CashRegisterService $registers) {}

    /**
     * The open register, or null when there is none.
     */
    public function current(): CashRegisterResource|JsonResponse
    {
        $register = $this->registers->current();

        return $register === null ? new JsonResponse(['data' => null]) : CashRegisterResource::make($register);
    }

    public function store(OpenRegisterRequest $request): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        return CashRegisterResource::make($this->registers->open($actor, $request->openingCents()))->response()->setStatusCode(201);
    }

    public function close(CloseRegisterRequest $request, CashRegister $register): CashRegisterResource
    {
        /** @var User $actor */
        $actor = $request->user();

        return CashRegisterResource::make($this->registers->close($register, $actor, $request->countedCents(), $request->expectedCents()));
    }
}
