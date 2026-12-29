<?php

declare(strict_types=1);

namespace App\Support;

/** Amounts are kept in cents and travel in pesos, as the clinic writes them: 950 or 900.5. */
final class Pesos
{
    /** What an amount in pesos has to look like in a request. */
    public const array RULES = ['numeric', 'min:0', 'max:1000000', 'decimal:0,2'];

    public static function toCents(float $pesos): int
    {
        return (int) round($pesos * 100);
    }

    /** «$950», or «$1,250.50» when there are cents. */
    public static function format(int $cents): string
    {
        return '$'.number_format($cents / 100, $cents % 100 === 0 ? 0 : 2);
    }

    public static function fromCents(int $cents): int|float
    {
        return $cents % 100 === 0 ? intdiv($cents, 100) : $cents / 100;
    }
}
