<?php

declare(strict_types=1);

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Support\Str;
use Normalizer;

trait CleansText
{
    /**
     * The same letters always written the same way, without spare spaces nor characters nobody can see.
     */
    private function clean(string $text): string
    {
        $visible = Str::squish((string) preg_replace(['/[\x{200B}\x{2060}\x{FEFF}]+/u', '/\p{Cc}+/u'], ['', ' '], $text));

        $composed = Normalizer::normalize($visible, Normalizer::FORM_C);

        return is_string($composed) ? $composed : $visible;
    }
}
