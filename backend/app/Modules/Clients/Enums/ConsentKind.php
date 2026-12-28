<?php

declare(strict_types=1);

namespace App\Modules\Clients\Enums;

/**
 * The consents of the clinic's paper form.
 */
enum ConsentKind: string
{
    case Procedure = 'procedure';
    case Photos = 'photos';
    case Product = 'product';

    /**
     * Whether its text names the physician who informed the patient.
     */
    public function namesPhysician(): bool
    {
        return $this !== self::Photos;
    }
}
