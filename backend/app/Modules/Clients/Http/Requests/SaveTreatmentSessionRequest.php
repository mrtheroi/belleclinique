<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Appointment;
use App\Models\Client;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * What was applied in a session: the product's lot, the dose and a note, at least one of them.
 */
final class SaveTreatmentSessionRequest extends DocumentRequest
{
    private const array FIELDS = ['lot', 'dose', 'note'];

    private ?Appointment $treatmentSession = null;

    protected function resourceType(): string
    {
        return 'treatment-sessions';
    }

    #[\Override]
    protected function resourceId(): string
    {
        return (string) $this->treatmentSession()->id;
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        $tidy = [];
        foreach (self::FIELDS as $field) {
            $value = $this->input($field);
            $tidy[$field] = is_string($value) ? (trim($value) === '' ? null : trim($value)) : $value;
        }
        $this->merge($tidy);
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        return [
            'lot' => ['nullable', 'string', 'max:100'],
            'dose' => ['nullable', 'string', 'max:100'],
            'revision' => ['required', 'integer', 'min:0'],
            'note' => ['required_without_all:lot,dose', 'nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'note.required_without_all' => 'Escribe el lote, la dosis o una nota.',
            'revision' => 'Falta indicar qué versión de la sesión se está cambiando.',
            'lot.string' => 'El lote debe ser un texto.',
            'dose.string' => 'La dosis debe ser un texto.',
            'note.string' => 'La nota debe ser un texto.',
            'lot.max' => 'El lote es demasiado largo.',
            'dose.max' => 'La dosis es demasiado larga.',
            'note.max' => 'La nota es demasiado larga.',
        ];
    }

    /**
     * The session of this patient the route names, or 404. It is looked for in her file and not in the agenda, where
     * a specialist finds only her own appointments: whoever may see the file may see all its sessions.
     */
    public function treatmentSession(): Appointment
    {
        /** @var Client $client */
        $client = $this->route('client');

        return $this->treatmentSession ??= $client->treatmentSessions()->where('id', $this->route('session'))->firstOrFail();
    }

    /**
     * The revision the person had in front of them: 0 when nobody had captured it.
     */
    public function revision(): int
    {
        return $this->integer('revision');
    }

    /**
     * @return array{lot: string|null, dose: string|null, note: string|null}
     */
    public function record(): array
    {
        /** @var array{lot: string|null, dose: string|null, note: string|null} */
        return $this->safe(self::FIELDS);
    }
}
