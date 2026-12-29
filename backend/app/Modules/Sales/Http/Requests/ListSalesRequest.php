<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Requests;

use App\Models\Client;
use Illuminate\Foundation\Http\FormRequest;

/** The sales of one day: `?filter[date]=2026-12-29`, or today, on the clinic's calendar. */
final class ListSalesRequest extends FormRequest
{
    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return ['filter' => ['sometimes', 'array'], 'filter.date' => ['bail', 'sometimes', 'date_format:Y-m-d', 'after:1999-12-31']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['filter' => 'Busca con filter[date].', 'filter.date' => 'Elige una fecha.'];
    }

    public function day(): string
    {
        return $this->filled('filter.date') ? $this->string('filter.date')->toString() : Client::clinicToday()->toDateString();
    }
}
