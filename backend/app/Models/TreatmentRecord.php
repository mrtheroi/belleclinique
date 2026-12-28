<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * What was applied in a session and how it went. When, what service and who attended are the appointment's.
 *
 * @property int $id
 * @property int $appointment_id
 * @property string|null $lot
 * @property string|null $dose
 * @property string|null $note
 * @property int $recorded_by_id who captured it last
 * @property int $revision how many times it has been saved
 */
#[Fillable(['lot', 'dose', 'note'])]
class TreatmentRecord extends Model
{
    /**
     * @return BelongsTo<User, $this>
     */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by_id');
    }
}
