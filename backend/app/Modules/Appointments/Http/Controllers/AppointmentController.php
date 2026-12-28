<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Controllers;

use App\Models\Appointment;
use App\Modules\Appointments\Http\Requests\BookAppointmentRequest;
use App\Modules\Appointments\Http\Requests\ListAppointmentsRequest;
use App\Modules\Appointments\Http\Requests\RescheduleAppointmentRequest;
use App\Modules\Appointments\Http\Requests\UpdateAppointmentRequest;
use App\Modules\Appointments\Http\Resources\AppointmentResource;
use App\Modules\Appointments\Services\AppointmentService;
use Illuminate\Database\Eloquent\Collection;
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

        $this->appointments->withClientAccess(new Collection([$appointment]), $request->actor());

        return AppointmentResource::make($appointment)->response()->setStatusCode(201);
    }

    public function update(UpdateAppointmentRequest $request, Appointment $appointment): AppointmentResource
    {
        $specialist = $request->specialist();
        $changed = $specialist === null
            ? $this->appointments->changeStatus($appointment, $request->status(), $request->actor())
            : $this->appointments->reassign($appointment, $specialist);
        $this->appointments->withClientAccess(new Collection([$changed]), $request->actor());

        return AppointmentResource::make($changed);
    }

    public function reschedule(RescheduleAppointmentRequest $request, Appointment $appointment): AppointmentResource
    {
        $moved = $this->appointments->reschedule($appointment, $request->specialist(), $request->day(), $request->startTime());
        $this->appointments->withClientAccess(new Collection([$moved]), $request->actor());

        return AppointmentResource::make($moved);
    }
}
