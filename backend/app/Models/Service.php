<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\ServiceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Something the clinic offers: its area, how long it takes and what it costs. It is switched off, never deleted.
 *
 * @property int $id
 * @property string $name
 * @property string $search_name
 * @property string $area
 * @property int $duration_minutes
 * @property int $price_cents
 * @property bool $is_active
 */
#[Fillable(['name', 'area', 'duration_minutes', 'price_cents', 'is_active'])]
class Service extends Model
{
    /** @use HasFactory<ServiceFactory> */
    use HasFactory;

    /** A new service is offered from the start. */
    protected $attributes = ['is_active' => true];

    /**
     * Keeps a lowercase, accent-free copy of the name so two services cannot share it.
     */
    protected static function booted(): void
    {
        static::saving(function (Service $service): void {
            $service->search_name = self::searchable($service->name);
        });
    }

    public static function searchable(string $text): string
    {
        return Str::lower(Str::ascii($text));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['duration_minutes' => 'integer', 'price_cents' => 'integer', 'is_active' => 'boolean'];
    }
}
