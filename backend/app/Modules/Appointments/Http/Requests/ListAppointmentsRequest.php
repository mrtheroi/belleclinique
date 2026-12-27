<?php

declare(strict_types=1);

namespace App\Modules\Appointments\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

/**
 * The agenda of one day: `?date=2026-12-29`, on the clinic's clock.
 */
final class ListAppointmentsRequest extends FormRequest
{
    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return ['date' => ['required', 'date_format:Y-m-d']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['date' => 'Elige una fecha.'];
    }

    public function viewer(): User
    {
        /** @var User */
        return $this->user();
    }

    public function day(): string
    {
        return $this->string('date')->toString();
    }
}
