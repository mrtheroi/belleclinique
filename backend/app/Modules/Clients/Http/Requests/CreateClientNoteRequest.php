<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use Illuminate\Contracts\Validation\ValidationRule;

final class CreateClientNoteRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'client-notes';
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        return ['body' => ['required', 'string', 'max:5000']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['body' => 'Escribe la nota.'];
    }

    public function body(): string
    {
        return $this->string('body')->trim()->toString();
    }
}
