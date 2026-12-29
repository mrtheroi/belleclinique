<?php

declare(strict_types=1);

namespace App\Modules\Sales\Services;

use App\Models\CashRegister;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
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

    private function alreadyOpen(): ValidationException
    {
        return ValidationException::withMessages(['register' => 'La caja ya está abierta.']);
    }
}
