<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Consents\ConsentText;
use App\Modules\Clients\Enums\ConsentKind;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * What a consent needs to fill in its text, to read it before signing.
 */
class PreviewConsentRequest extends DocumentRequest
{
    private const array FIELDS = [
        'procedure' => ['procedure'],
        'photos' => ['use', 'face'],
        'product' => ['treatment', 'product', 'zones'],
    ];

    /** PostgreSQL cuts a text at a null character, and the rest have no place in a document either. */
    private const string NO_CONTROL_CHARACTERS = 'not_regex:/[\x00-\x1F\x7F]/';

    private ?ConsentText $consentText = null;

    protected function resourceType(): string
    {
        return 'consent-previews';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        foreach (array_merge(...array_values(self::FIELDS)) as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => Str::squish($this->string($field)->toString())]);
            }
        }
    }

    /**
     * @return array<string, list<string|ValidationRule|\Stringable>>
     */
    public function rules(): array
    {
        return [
            'kind' => ['bail', 'required', 'string', Rule::enum(ConsentKind::class)],
            'procedure' => ['exclude_unless:kind,procedure', 'required', 'string', 'max:200', self::NO_CONTROL_CHARACTERS],
            'use' => ['exclude_unless:kind,photos', 'required', 'string', Rule::in(['clinical', 'promotional'])],
            'face' => ['exclude_unless:kind,photos', 'required', 'string', Rule::in(['shown', 'hidden'])],
            'treatment' => ['exclude_unless:kind,product', 'required', 'string', 'max:200', self::NO_CONTROL_CHARACTERS],
            'product' => ['exclude_unless:kind,product', 'required', 'string', 'max:200', self::NO_CONTROL_CHARACTERS],
            'zones' => ['exclude_unless:kind,product', 'required', 'string', 'max:200', self::NO_CONTROL_CHARACTERS],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isEmpty() && $this->kind()->namesPhysician() && ! ConsentText::physicianIsKnown()) {
                $validator->errors()->add('kind', 'Falta configurar el nombre y la cédula de la médica responsable.');
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'not_regex' => 'Quita los caracteres no válidos.',
            'max' => 'Usa :max caracteres o menos.',
            'kind' => 'Elige un consentimiento.',
            'procedure' => 'Escribe el procedimiento.',
            'use' => 'Elige para qué se autorizan las fotografías.',
            'face' => 'Elige si se puede mostrar el rostro.',
            'treatment' => 'Escribe el tratamiento.',
            'product' => 'Escribe el producto.',
            'zones' => 'Escribe la zona a tratar.',
        ];
    }

    public function kind(): ConsentKind
    {
        return ConsentKind::from($this->string('kind')->toString());
    }

    /**
     * The text for this patient as it reads now, captured by whoever is signed in.
     */
    public function consentText(): ConsentText
    {
        /** @var Client $client */
        $client = $this->route('client');
        $details = [];
        foreach (self::FIELDS[$this->kind()->value] as $field) {
            $details[$field] = $this->string($field)->toString();
        }

        return $this->consentText ??= new ConsentText($this->kind(), $details, $client, $this->capturer());
    }

    public function capturer(): User
    {
        /** @var User */
        return $this->user();
    }
}
