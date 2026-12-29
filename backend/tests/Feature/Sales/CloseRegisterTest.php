<?php

declare(strict_types=1);

use App\Models\CashRegister;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    $this->travelTo('2026-12-30 01:30:00');
    $this->admin = userWithRole(Role::Administrator, ['name' => 'Claudia Mena']);
    $this->register = CashRegister::factory()->for($this->admin, 'openedBy')->create(['opening_cents' => 200000]);
    $this->client = Client::factory()->create();
    $this->filler = Service::factory()->create(['price_cents' => 90050]);
    foreach (['cash', 'cash', 'cash', 'card', 'transfer'] as $method) {
        $this->last = charge(['payment_method' => $method, 'total' => 900.5])->json('data.id');
    }
    $cancelled = charge(['payment_method' => 'cash', 'total' => 900.5])->json('data.id');
    $this->postJson("/api/sales/{$cancelled}/cancellation", document('sale-cancellations', ['reason' => 'Error']))->assertOk();
});

function closeRegister(mixed $counted, mixed $expected = 4701.5, ?User $actor = null): TestResponse
{
    $test = test();

    return $test->actingAs($actor ?? $test->admin)->postJson("/api/cash-registers/{$test->register->id}/closing", document('cash-register-closings', [
        'counted_cash' => $counted, 'expected_cash' => $expected,
    ]));
}

it('adds up what was charged in it, without the cancelled sales', function (): void {
    $this->getJson('/api/cash-registers/current')->assertOk()
        ->assertJsonPath('data.attributes.totals', ['card' => 900.5, 'transfer' => 900.5, 'cash' => 2701.5])
        ->assertJsonPath('data.attributes.expected_cash', 4701.5);
});

it('closes with the cash counted, whatever the difference', function (int|float $counted): void {
    closeRegister($counted)->assertOk()->assertJsonPath('data.attributes.closing', [
        'on' => '2026-12-29', 'at' => '19:30', 'by_name' => 'Claudia Mena', 'expected_cash' => 4701.5, 'counted_cash' => $counted,
    ]);

    $this->getJson('/api/cash-registers/current')->assertExactJson(['data' => null]);
    charge()->assertJsonApiValidationErrors(['register' => 'La caja está cerrada. Ábrela para cobrar.']);
})->with([4701.5, 4700, 5000, 0]);

it('does not close when a sale in cash came in while counting', function (): void {
    charge(['payment_method' => 'cash', 'total' => 900.5])->assertCreated();

    closeRegister(4701.5)->assertJsonApiValidationErrors([
        'expected_cash' => 'Se cobró o canceló una venta mientras contabas: ahora el efectivo esperado es $5,602. Revísalo antes de cerrar.',
    ]);
    expect($this->register->refresh()->is_open)->toBeTrue();
});

it('does not close when a sale in cash was cancelled while counting', function (): void {
    $sale = charge(['payment_method' => 'cash', 'total' => 900.5])->json('data.id');
    $this->postJson("/api/sales/{$sale}/cancellation", document('sale-cancellations', ['reason' => 'Error']))->assertOk();

    closeRegister(5602, 5602)->assertJsonApiValidationErrors([
        'expected_cash' => 'Se cobró o canceló una venta mientras contabas: ahora el efectivo esperado es $4,701.50. Revísalo antes de cerrar.',
    ]);
    expect($this->register->refresh()->is_open)->toBeTrue();
});

it('closes once: again it answers the same, and with another count it is told', function (): void {
    closeRegister(4700)->assertOk();
    closeRegister(4700)->assertOk()->assertJsonPath('data.attributes.closing.counted_cash', 4700);

    closeRegister(4701)->assertJsonApiValidationErrors(['register' => 'La caja ya está cerrada.']);
});

it('asks for the cash counted', function (mixed $counted): void {
    closeRegister($counted)->assertJsonApiValidationErrors(['counted_cash' => 'Escribe el efectivo contado. Puede ser 0.']);
})->with([null, 'mucho', -1, 1.005]);

it('needs sales.create', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    app(RolePermissionService::class)->grant($role, 'sales.view');
    $assistant = userWithRole(Role::Assistant);
    closeRegister(4700, actor: $assistant)->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.create');
    closeRegister(4700, actor: $assistant)->assertOk();
});
