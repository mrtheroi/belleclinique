<?php

declare(strict_types=1);

namespace App\Modules\Specialists\Http\Requests;

use App\Modules\Specialists\Enums\Area;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

/**
 * The `specialist: {areas, room}` attribute of a user document, shared by inviting and editing a user.
 */
trait ValidatesSpecialistProfile
{
    /**
     * @param  Closure(): bool  $required  whether her areas and room must come in this request
     * @return array<string, list<string|ValidationRule|\Stringable|Closure>>
     */
    protected function specialistProfileRules(Closure $required): array
    {
        return [
            'specialist' => ['sometimes', 'nullable', 'array:areas,room'],
            'specialist.areas' => [Rule::requiredIf($required), 'array'],
            'specialist.areas.*' => [Rule::enum(Area::class)],
            'specialist.room' => [Rule::requiredIf($required), 'string', 'max:100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function specialistProfileMessages(): array
    {
        return [
            'specialist.areas.required' => 'Elige al menos un área.',
            'specialist.areas.*' => 'Elige facial, inyectables o corporales.',
            'specialist.room.required' => 'Escribe su cabina o consultorio.',
            'specialist.room.max' => 'Escribe una cabina más corta.',
        ];
    }

    /** Whether the request brings a profile, not just `specialist: null`. */
    private function givesProfile(): bool
    {
        return $this->has('specialist') && $this->input('specialist') !== null;
    }

    /**
     * @return array{areas: list<string>, room: string}|null
     */
    public function specialist(): ?array
    {
        $profile = $this->validated('specialist');
        if (! is_array($profile)) {
            return null;
        }
        /** @var list<string> $areas */
        $areas = array_values(array_filter((array) ($profile['areas'] ?? []), 'is_string'));

        $room = $profile['room'] ?? '';

        return ['areas' => $areas, 'room' => is_string($room) ? trim($room) : ''];
    }
}
