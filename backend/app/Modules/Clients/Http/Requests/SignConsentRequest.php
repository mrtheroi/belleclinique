<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use Illuminate\Validation\Validator;

/**
 * The consent with the patient's signature, under the very text that was read.
 */
final class SignConsentRequest extends PreviewConsentRequest
{
    #[\Override]
    protected function resourceType(): string
    {
        return 'consents';
    }

    #[\Override]
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'text_hash' => ['present'],
            // A PNG for real: what follows the comma starts as every PNG does.
            'signature' => ['bail', 'required', 'string', 'max:500000', 'regex:/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+\/]*+={0,2}$/D'],
            'confirmed' => ['accepted'],
        ];
    }

    #[\Override]
    public function after(): array
    {
        return [...parent::after(), function (Validator $validator): void {
            if ($validator->errors()->isEmpty() && $this->input('text_hash') !== $this->consentText()->hash()) {
                $validator->errors()->add('text_hash', 'El texto cambió desde que se leyó. Vuelve a leerlo antes de firmar.');
            }
        }];
    }

    #[\Override]
    public function messages(): array
    {
        return [
            ...parent::messages(),
            'text_hash' => 'El texto cambió desde que se leyó. Vuelve a leerlo antes de firmar.',
            'signature.max' => 'La firma es demasiado grande. Bórrala y vuelve a firmar.',
            'signature' => 'Falta la firma del paciente.',
            'confirmed' => 'Confirma que el paciente leyó el consentimiento.',
        ];
    }

    public function signature(): string
    {
        return $this->string('signature')->toString();
    }
}
