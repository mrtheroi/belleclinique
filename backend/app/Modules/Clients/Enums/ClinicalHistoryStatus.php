<?php

declare(strict_types=1);

namespace App\Modules\Clients\Enums;

enum ClinicalHistoryStatus: string
{
    /** Saved with «Guardar y salir»: «Captura en pausa». */
    case Draft = 'draft';
    /** Signed by the client: «Capturada por …». */
    case Complete = 'complete';
}
