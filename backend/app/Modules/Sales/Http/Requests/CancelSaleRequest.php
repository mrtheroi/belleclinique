<?php

declare(strict_types=1);

namespace App\Modules\Sales\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Support\CleansText;

/** Why a sale is cancelled. */
final class CancelSaleRequest extends DocumentRequest
{
    use CleansText;

    protected function resourceType(): string
    {
        return 'sale-cancellations';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        if (is_string($this->input('reason'))) {
            $this->merge(['reason' => $this->clean($this->string('reason')->toString())]);
        }
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'max:500']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['reason' => 'Escribe el motivo.', 'reason.max' => 'Escribe un motivo más corto.'];
    }

    public function reason(): string
    {
        return $this->string('reason')->toString();
    }
}
