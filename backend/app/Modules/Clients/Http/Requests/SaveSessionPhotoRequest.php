<?php

declare(strict_types=1);

namespace App\Modules\Clients\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Appointment;
use App\Models\Client;
use GdImage;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Validator;

/**
 * A photo of a session, as a JPEG data URL.
 */
final class SaveSessionPhotoRequest extends DocumentRequest
{
    private const string DATA_URL = 'data:image/jpeg;base64,';

    /** The screen sends no more than this; opening a larger image could exhaust the memory. */
    private const int MAX_SIDE = 2000;

    private const string UNREADABLE = 'No pudimos abrir la foto. Elige otra.';

    private const string TOO_LARGE = 'La foto es demasiado grande.';

    private string $jpeg = '';

    protected function resourceType(): string
    {
        return 'session-photos';
    }

    /**
     * The session is looked for first: outside the patient's file there is nothing to validate.
     */
    protected function prepareForValidation(): void
    {
        $this->treatmentSession();

        parent::prepareForValidation();
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        return [
            'image' => ['bail', 'required', 'string', 'max:6000000', 'starts_with:'.self::DATA_URL],
            'replaces' => ['nullable', 'string'],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $problem = $validator->errors()->isEmpty() ? $this->openImage() : null;
            if ($problem !== null) {
                $validator->errors()->add('image', $problem);
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'image.required' => 'Elige una foto.',
            'image.max' => self::TOO_LARGE,
            'image' => self::UNREADABLE,
            'replaces' => 'La foto que se reemplaza no es válida.',
        ];
    }

    /**
     * Opens the photo and writes it again: what is kept is only the image, without the place or the device a phone
     * writes in it. Returns what keeps it from being taken.
     */
    private function openImage(): ?string
    {
        $bytes = (string) base64_decode(substr($this->string('image')->toString(), strlen(self::DATA_URL)), true);
        // Only reads the header: the size is known before opening the image.
        $size = @getimagesizefromstring($bytes);
        if ($size !== false && max($size[0], $size[1]) > self::MAX_SIDE) {
            return self::TOO_LARGE;
        }
        $image = $size !== false && $size[2] === IMAGETYPE_JPEG ? @imagecreatefromstring($bytes) : false;
        if ($image === false) {
            return self::UNREADABLE;
        }

        $image = $this->upright($image, $bytes);
        ob_start();
        imagejpeg($image, null, 88);
        $this->jpeg = (string) ob_get_clean();

        return null;
    }

    /**
     * Turns the pixels as the mark of a phone held on its side asks: the mark goes with the rest of the metadata.
     */
    private function upright(GdImage $image, string $bytes): GdImage
    {
        $stream = fopen('php://memory', 'r+b');
        if ($stream === false) {
            return $image;
        }
        fwrite($stream, $bytes);
        rewind($stream);
        $metadata = @exif_read_data($stream);
        fclose($stream);

        $orientation = $metadata === false ? 1 : ($metadata['Orientation'] ?? 1);
        $degrees = match ($orientation) {
            3 => 180,
            5, 6 => 270,
            7, 8 => 90,
            default => 0,
        };
        $turned = $degrees === 0 ? $image : imagerotate($image, $degrees, 0);
        $image = $turned === false ? $image : $turned;
        if (in_array($orientation, [2, 5, 7], true)) {
            imageflip($image, IMG_FLIP_HORIZONTAL);
        } elseif ($orientation === 4) {
            imageflip($image, IMG_FLIP_VERTICAL);
        }

        return $image;
    }

    /**
     * The session of this patient the route names, or 404.
     */
    public function treatmentSession(): Appointment
    {
        /** @var Client $client */
        $client = $this->route('client');

        return $client->treatmentSessions()->where('id', $this->route('session'))->firstOrFail();
    }

    public function jpeg(): string
    {
        return $this->jpeg;
    }

    public function replaces(): ?string
    {
        return $this->input('replaces') === null ? null : $this->string('replaces')->toString();
    }
}
