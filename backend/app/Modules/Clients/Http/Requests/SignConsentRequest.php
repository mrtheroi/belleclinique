<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use Illuminate\Validation\Validator;

/**
 * The consent with the patient's signature, under the very text that was read.
 */
final class SignConsentRequest extends PreviewConsentRequest
{
    private const string DATA_URL = 'data:image/png;base64,';

    /** Far more than the signature pad draws; opening a larger image could exhaust the memory. */
    private const int MAX_SIDE = 2000;

    private const string TOO_LARGE = 'La firma es demasiado grande. Bórrala y vuelve a firmar.';

    private const string MISSING = 'Falta la firma del paciente.';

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
            'signature' => ['bail', 'required', 'string', 'max:500000', 'regex:/^data:image\/png;base64,[A-Za-z0-9+\/]++={0,2}$/D'],
            'confirmed' => ['accepted'],
        ];
    }

    #[\Override]
    public function after(): array
    {
        return [...parent::after(), function (Validator $validator): void {
            $problem = $validator->errors()->has('signature') ? null : $this->signatureProblem();
            if ($problem !== null) {
                $validator->errors()->add('signature', $problem);
            }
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
            'signature.max' => self::TOO_LARGE,
            'signature' => self::MISSING,
            'confirmed' => 'Confirma que el paciente leyó el consentimiento.',
        ];
    }

    /**
     * What keeps the drawing from being kept. A signed consent is never corrected, so it has to be one that can be seen.
     */
    private function signatureProblem(): ?string
    {
        $image = (string) base64_decode(substr($this->signature(), strlen(self::DATA_URL)), true);
        // Only reads the header: the size is known before opening the image.
        $size = @getimagesizefromstring($image);
        if ($size !== false && max($size[0], $size[1]) > self::MAX_SIDE) {
            return self::TOO_LARGE;
        }

        return $size === false || $size[2] !== IMAGETYPE_PNG || @imagecreatefromstring($image) === false ? self::MISSING : null;
    }

    public function signature(): string
    {
        return $this->string('signature')->toString();
    }
}
