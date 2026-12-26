<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Client;
use App\Modules\Clients\ClinicalHistory\HistoryForm;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use App\Modules\Clients\Enums\Sex;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Saves the clinical history: as a draft («Guardar y salir») or complete and signed («Guardar historia clínica»).
 */
final class SaveClinicalHistoryRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'clinical-histories';
    }

    /**
     * The route already asks for records.create; a completed history also needs records.update.
     */
    public function authorize(): bool
    {
        $stored = $this->client()->clinicalHistory;

        return $stored?->status !== ClinicalHistoryStatus::Complete || ($this->user()?->can('records.update') ?? false);
    }

    /**
     * @return array<string, list<string|ValidationRule|\Stringable>>
     */
    public function rules(): array
    {
        $yesNo = Rule::in(['yes', 'no']);
        $rules = [
            'complete' => ['required', 'boolean'],
            'signature' => ['exclude_unless:complete,true', 'required', 'string', 'starts_with:data:image/png;base64,', 'max:500000'],
            'confirmed' => ['exclude_unless:complete,true', 'accepted'],
            // A draft may be empty («Guardar y salir» right after opening it); completing checks every section.
            'answers' => ['present', 'array:hereditary,questions,light_detail,gyneco,reason,assessment'],
            'answers.hereditary' => ['nullable', 'array:'.implode(',', [...HistoryForm::HEREDITARY_DISEASES, 'cancer_type'])],
            'answers.hereditary.cancer_type' => ['nullable', 'string', 'max:255'],
            'answers.questions' => ['nullable', 'array:'.implode(',', array_keys(HistoryForm::QUESTIONS))],
            'answers.light_detail' => ['nullable', 'string', 'max:500'],
            'answers.gyneco' => ['nullable', 'array:'.implode(',', ['answered', ...HistoryForm::GYNECO_YES_NO, ...HistoryForm::GYNECO_TEXT])],
            'answers.gyneco.answered' => ['nullable', Rule::in(HistoryForm::GYNECO_ANSWERED)],
            'answers.reason' => ['nullable', 'string', 'max:5000'],
            'answers.assessment' => ['nullable', 'array:'.implode(',', HistoryForm::ASSESSMENT)],
        ];
        foreach (HistoryForm::HEREDITARY_DISEASES as $disease) {
            $rules["answers.hereditary.$disease"] = ['nullable', 'list'];
            $rules["answers.hereditary.$disease.*"] = ['distinct', Rule::in([...HistoryForm::RELATIVES, HistoryForm::NOBODY])];
        }
        foreach (HistoryForm::QUESTIONS as $question => $details) {
            $rules["answers.questions.$question"] = ['nullable', 'array:answer,details'];
            $rules["answers.questions.$question.answer"] = ['nullable', $yesNo];
            $rules["answers.questions.$question.details"] = ['nullable', 'array:'.implode(',', $details)];
            foreach ($details as $detail) {
                $rules["answers.questions.$question.details.$detail"] = ['nullable', 'string', 'max:500'];
            }
        }
        foreach (HistoryForm::GYNECO_YES_NO as $field) {
            $rules["answers.gyneco.$field"] = ['nullable', $yesNo];
        }
        foreach (HistoryForm::GYNECO_TEXT as $field) {
            $rules["answers.gyneco.$field"] = ['nullable', 'string', 'max:255'];
        }
        foreach (HistoryForm::ASSESSMENT as $field) {
            $rules["answers.assessment.$field"] = ['nullable', 'string', 'max:2000'];
        }

        return $this->completes() ? array_merge_recursive($rules, $this->completeRules()) : $rules;
    }

    /**
     * What «Guardar historia clínica» needs: every section answered, as the design's «Faltan datos» checks.
     *
     * @return array<string, list<string>>
     */
    private function completeRules(): array
    {
        $rules = ['answers.reason' => ['required']];
        foreach (HistoryForm::HEREDITARY_DISEASES as $disease) {
            $rules["answers.hereditary.$disease"] = ['required'];
        }
        foreach (array_keys(HistoryForm::QUESTIONS) as $question) {
            $rules["answers.questions.$question.answer"] = ['required'];
        }
        if ($this->client()->sex !== Sex::Male) {
            $rules['answers.gyneco.answered'] = ['required'];
        }

        return $rules;
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            foreach (HistoryForm::HEREDITARY_DISEASES as $disease) {
                $relatives = $this->input("answers.hereditary.$disease");
                if (is_array($relatives) && in_array(HistoryForm::NOBODY, $relatives, true) && count($relatives) > 1) {
                    $validator->errors()->add("answers.hereditary.$disease", 'Marca una opción en cada enfermedad.');
                }
            }
            if (! $this->completes()) {
                return;
            }
            foreach (HistoryForm::QUESTIONS as $question => $details) {
                $given = $this->input("answers.questions.$question.details");
                $filled = array_filter(is_array($given) ? $given : [], fn (mixed $value): bool => is_string($value) && trim($value) !== '');
                if ($details !== [] && $this->input("answers.questions.$question.answer") === 'yes' && $filled === []) {
                    $validator->errors()->add("answers.questions.$question.details", 'Completa este dato.');
                }
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $missing = collect($this->completeRules())->mapWithKeys(fn (array $rules, string $field): array => [
            "$field.required" => str_starts_with($field, 'answers.hereditary.') ? 'Marca una opción en cada enfermedad.' : 'Completa este dato.',
        ]);

        return [
            ...$missing->all(),
            'signature.required' => 'Falta la firma del paciente.',
            'confirmed.accepted' => 'Confirma que el paciente leyó el resumen.',
        ];
    }

    private function client(): Client
    {
        /** @var Client */
        return $this->route('client');
    }

    public function completes(): bool
    {
        return $this->boolean('complete');
    }

    public function signature(): string
    {
        return $this->string('signature')->toString();
    }

    /**
     * @return array<string, mixed>
     */
    public function answers(): array
    {
        /** @var array<string, mixed> */
        return $this->validated('answers');
    }
}
