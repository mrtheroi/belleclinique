<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Clients\Enums\PhotoAngle;
use App\Modules\Clients\Enums\PhotoMoment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A photo of a session, one for each moment and angle. The file lives in the private storage.
 *
 * @property int $id another one when the photo is replaced
 * @property int $appointment_id
 * @property PhotoMoment $moment
 * @property PhotoAngle $angle
 * @property string $path
 * @property int $uploaded_by_id
 * @property-read User $uploadedBy
 */
class SessionPhoto extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['moment' => PhotoMoment::class, 'angle' => PhotoAngle::class];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_id');
    }
}
