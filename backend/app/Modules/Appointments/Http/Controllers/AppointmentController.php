<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Controllers;

use App\Modules\Appointments\Http\Requests\BookAppointmentRequest;
use App\Modules\Appointments\Http\Requests\ListAppointmentsRequest;
use App\Modules\Appointments\Http\Resources\AppointmentResource;
use App\Modules\Appointments\Services\AppointmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class AppointmentController
{
    public function __construct(private readonly AppointmentService $appointments) {}

    public function index(ListAppointmentsRequest $request): AnonymousResourceCollection
    {
        return AppointmentResource::collection($this->appointments->day($request->day(), $request->viewer()));
    }

    public function store(BookAppointmentRequest $request): JsonResponse
    {
        $appointment = $this->appointments->book(
            $request->client(),
            $request->service(),
            $request->specialist(),
            $request->day(),
            $request->startTime(),
            $request->actor(),
        );

        return AppointmentResource::make($appointment)->response()->setStatusCode(201);
    }
}
