<?php

declare(strict_types=1);

namespace App\Modules\Sales\Services;

use App\Models\CashRegister;
use App\Models\User;
use App\Modules\Sales\Enums\PaymentMethod;
use App\Support\Pesos;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class CashRegisterService
{
    public function current(): ?CashRegister
    {
        return CashRegister::query()->with('openedBy')->where('is_open', true)->first();
    }

    public function open(User $actor, int $openingCents): CashRegister
    {
        if ($this->current() !== null) {
            throw $this->alreadyOpen();
        }

        $register = new CashRegister;
        $register->is_open = true;
        $register->opening_cents = $openingCents;
        $register->opened_by_id = $actor->id;
        try {
            $register->save();
        } catch (UniqueConstraintViolationException) {
            // Someone else opened it a moment before.
            throw $this->alreadyOpen();
        }

        return $register;
    }

    /**
     * Closes it with the cash counted, only over the one that was expected on screen: a sale charged or cancelled while
     * counting would look like money left over or missing.
     */
    public function close(CashRegister $register, User $actor, int $countedCents, int $seenExpectedCents): CashRegister
    {
        return DB::transaction(function () use ($register, $actor, $countedCents, $seenExpectedCents): CashRegister {
            $register = CashRegister::query()->lockForNoKeyUpdate()->findOrFail($register->id);
            if ($register->is_open !== true) {
                // The same cut sent again after losing the answer.
                if ($register->closed_by_id === $actor->id && $register->counted_cents === $countedCents) {
                    return $register;
                }
                throw ValidationException::withMessages(['register' => 'La caja ya está cerrada.']);
            }

            $expected = $register->opening_cents + $register->totals()[PaymentMethod::Cash->value];
            if ($expected !== $seenExpectedCents) {
                throw ValidationException::withMessages([
                    'expected_cash' => 'Se cobró o canceló una venta mientras contabas: ahora el efectivo esperado es '.Pesos::format($expected).'. Revísalo antes de cerrar.',
                ]);
            }

            $register->is_open = null;
            $register->closed_at = now();
            $register->closed_by_id = $actor->id;
            $register->expected_cents = $expected;
            $register->counted_cents = $countedCents;
            $register->save();

            return $register;
        });
    }

    private function alreadyOpen(): ValidationException
    {
        return ValidationException::withMessages(['register' => 'La caja ya está abierta.']);
    }
}
