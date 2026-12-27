<?php

declare(strict_types=1);

namespace App\Modules\Services\Http\Requests;

use App\Http\JsonApi\DocumentRequest;
use App\Models\Service;
use App\Modules\Specialists\Enums\Area;
use Closure;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** A service as the catalog keeps it: name, area, duration in minutes and price in pesos. */
class CreateServiceRequest extends DocumentRequest
{
    protected function resourceType(): string
    {
        return 'services';
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        if (is_string($this->input('name'))) {
            $this->merge(['name' => Str::squish($this->string('name')->toString())]);
        }
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['bail', 'required', 'string', 'max:255', $this->uniqueName(...)],
            'area' => ['required', Rule::enum(Area::class)],
            'duration_minutes' => ['required', 'integer', 'between:15,240', 'multiple_of:5'],
            'price' => ['required', 'numeric', 'min:0', 'max:1000000', 'decimal:0,2'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            // Not for the whole field: the unique name check says its own message.
            'name.required' => 'Escribe el nombre del servicio.',
            'name.string' => 'Escribe el nombre del servicio.',
            'name.max' => 'Escribe el nombre del servicio.',
            'area' => 'Elige un área.',
            'duration_minutes' => 'De 15 a 240 minutos, de 5 en 5.',
            'price' => 'Escribe el precio.',
        ];
    }

    /**
     * @return array{name: string, area: string, duration_minutes: int, price_cents: int}
     */
    public function service(): array
    {
        return [
            'name' => $this->string('name')->toString(),
            'area' => $this->string('area')->toString(),
            'duration_minutes' => $this->integer('duration_minutes'),
            'price_cents' => (int) round($this->float('price') * 100),
        ];
    }

    protected function correctedService(): ?Service
    {
        return null;
    }

    private function uniqueName(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $taken = Service::query()
            ->where('search_name', Service::searchable($value))
            ->when($this->correctedService(), fn ($query, Service $service) => $query->whereKeyNot($service->getKey()))
            ->exists();

        if ($taken) {
            $fail('Ya hay un servicio con ese nombre.');
        }
    }
}
