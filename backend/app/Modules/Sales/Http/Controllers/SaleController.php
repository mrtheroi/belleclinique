<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Controllers;

use App\Models\Sale;
use App\Models\User;
use App\Modules\Sales\Http\Requests\CancelSaleRequest;
use App\Modules\Sales\Http\Requests\ChargeSaleRequest;
use App\Modules\Sales\Http\Requests\ListSalesRequest;
use App\Modules\Sales\Http\Resources\SaleOptionResource;
use App\Modules\Sales\Http\Resources\SaleResource;
use App\Modules\Sales\Services\SaleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class SaleController
{
    public function __construct(private readonly SaleService $sales) {}

    public function index(ListSalesRequest $request): AnonymousResourceCollection
    {
        return SaleResource::collection($this->sales->day($request->day()));
    }

    public function options(): AnonymousResourceCollection
    {
        return SaleOptionResource::collection($this->sales->options());
    }

    /**
     * Answers 201 with the new sale, or 200 with the one already charged when it was sent again.
     */
    public function store(ChargeSaleRequest $request): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        $sale = $this->sales->charge($request->sale(), $actor);

        return SaleResource::make($sale)->response()->setStatusCode($sale->wasRecentlyCreated ? 201 : 200);
    }

    public function cancel(CancelSaleRequest $request, Sale $sale): SaleResource
    {
        /** @var User $actor */
        $actor = $request->user();

        return SaleResource::make($this->sales->cancel($sale, $request->reason(), $actor));
    }
}
