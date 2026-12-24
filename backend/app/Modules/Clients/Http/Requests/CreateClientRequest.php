<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Modules\Clients\Enums\MaritalStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

final class CreateClientRequest extends DocumentRequest
{
    private const array TEXT_FIELDS = ['name', 'occupation', 'language', 'religion', 'address', 'allergies'];

    protected function resourceType(): string
    {
        return 'clients';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        $tidy = [];
        foreach (self::TEXT_FIELDS as $field) {
            if (is_string($this->input($field))) {
                $tidy[$field] = Str::squish($this->string($field)->toString());
            }
        }
        if (is_string($this->input('phone'))) {
            $tidy['phone'] = preg_replace('/[\s\-().]/', '', $this->string('phone')->toString());
        }
        if (is_string($this->input('email'))) {
            $tidy['email'] = Str::lower($this->string('email')->trim()->toString());
        }

        $this->merge($tidy);
    }

    /**
     * @return array<string, list<string|ValidationRule|\Stringable>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255', 'regex:/^\S+(\s\S+)+$/u'],
            'birth_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.Client::clinicToday()->toDateString()],
            'marital_status' => ['required', Rule::enum(MaritalStatus::class)],
            'occupation' => ['required', 'string', 'max:255'],
            'language' => ['required', 'string', 'max:255'],
            'religion' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'allergies' => ['required', 'string', 'max:2000'],
            'phone' => ['required', 'string', 'regex:/^\d{10}$/'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ];
    }

    /**
     * One message per field, whatever rule it breaks.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name' => 'Escribe nombre y apellido.',
            'birth_date' => 'Escribe una fecha de nacimiento válida.',
            'marital_status' => 'Elige soltero(a) o casado(a).',
            'occupation' => 'Escribe su profesión.',
            'language' => 'Escribe su lengua.',
            'religion' => 'Escribe su religión.',
            'address' => 'Escribe su domicilio.',
            'allergies' => 'Escribe sus alergias o «Ninguna».',
            'phone' => 'El teléfono debe tener 10 dígitos.',
            'email' => 'Escribe un correo válido.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function personalData(): array
    {
        /** @var array<string, string> */
        return $this->validated();
    }
}
