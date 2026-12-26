<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Specialists\Enums\Area;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Someone on the staff who attends clients: the areas she works in and the room she works from.
 *
 * @property int $id
 * @property int $user_id
 * @property list<string> $areas
 * @property string $room
 * @property-read User $user
 */
#[Fillable(['areas', 'room'])]
class Specialist extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['areas' => 'array'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * The areas in the order the clinic lists them.
     *
     * @return list<string>
     */
    public function orderedAreas(): array
    {
        return array_values(array_filter(
            array_map(fn (Area $area): string => $area->value, Area::cases()),
            fn (string $area): bool => in_array($area, $this->areas, true),
        ));
    }
}
