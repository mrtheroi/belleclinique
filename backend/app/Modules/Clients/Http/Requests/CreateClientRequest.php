<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Modules\Clients\Enums\MaritalStatus;
use App\Modules\Clients\Enums\Sex;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The personal data of the clinical history: name, sex and phone are required, the rest is filled in at the visit.
 */
class CreateClientRequest extends DocumentRequest
{
    private const array TEXT_FIELDS = ['name', 'occupation', 'language', 'religion', 'address', 'allergies'];

    private const array OPTIONAL_FIELDS = ['birth_date', 'marital_status', 'occupation', 'language', 'religion', 'address', 'allergies', 'email'];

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
        foreach (self::OPTIONAL_FIELDS as $field) {
            if (($tidy[$field] ?? $this->input($field)) === '') {
                $tidy[$field] = null;
            }
        }

        $this->merge($tidy);
    }

    /**
     * @return array<string, list<string|ValidationRule|\Stringable|Closure>>
     */
    public function rules(): array
    {
        // Allergies are clinical: what someone who cannot see the clinical records sends about them is ignored.
        $allergies = $this->user()?->can('records.view') === true;

        return [
            'name' => ['bail', 'required', 'string', 'max:255', 'regex:/^\S+(\s\S+)+$/u', $this->uniqueName(...)],
            'sex' => ['required', Rule::enum(Sex::class)],
            'phone' => ['required', 'string', 'regex:/^\d{10}$/'],
            'email' => ['nullable', 'string', 'email', 'max:255'],
            'birth_date' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:'.Client::clinicToday()->toDateString()],
            'marital_status' => ['nullable', Rule::enum(MaritalStatus::class)],
            'occupation' => ['nullable', 'string', 'max:255'],
            'language' => ['nullable', 'string', 'max:255'],
            'religion' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'has_allergies' => $allergies ? ['nullable', 'boolean'] : ['exclude'],
            'allergies' => $allergies ? ['exclude_unless:has_allergies,true', 'required', 'string', 'max:2000'] : ['exclude'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            // Not for the whole field: the unique name check says its own message.
            'name.required' => 'Escribe nombre y apellido.',
            'name.string' => 'Escribe nombre y apellido.',
            'name.max' => 'Escribe nombre y apellido.',
            'name.regex' => 'Escribe nombre y apellido.',
            'sex' => 'Elige mujer u hombre.',
            'phone' => 'El teléfono debe tener 10 dígitos.',
            'email' => 'Revisa el correo, parece incompleto.',
            'birth_date' => 'Escribe una fecha válida.',
            'birth_date.before_or_equal' => 'La fecha no puede ser futura.',
            'marital_status' => 'Elige soltero, casado u otro.',
            'allergies' => 'Escribe a qué tiene alergia.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function personalData(): array
    {
        $data = $this->validated();
        if (array_key_exists('has_allergies', $data)) {
            // The boolean rule also takes 1, "1", "true"…: read them all as the same yes or no.
            $data['has_allergies'] = $data['has_allergies'] === null ? null : $this->boolean('has_allergies');
            $data['allergies'] = $data['has_allergies'] === true ? $data['allergies'] : null;
        }

        return $data;
    }

    /**
     * The client this request corrects, if any: it may keep its own name.
     */
    protected function correctedClient(): ?Client
    {
        return null;
    }

    private function uniqueName(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $taken = Client::query()
            ->where('search_name', Client::searchable($value))
            ->when($this->correctedClient(), fn ($query, Client $client) => $query->whereKeyNot($client->getKey()))
            ->exists();

        if ($taken) {
            $fail('Ya hay un paciente con ese nombre.');
        }
    }
}
