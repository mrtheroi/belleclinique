<?php

declare(strict_types=1);

use App\Models\CashRegister;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\DB;

beforeEach(function (): void {
    $this->travelTo('2026-12-29 14:55:00');
    $this->admin = userWithRole(Role::Administrator, ['name' => 'Claudia Mena']);
});

it('says there is no open register', function (): void {
    $this->actingAs($this->admin)->getJson('/api/cash-registers/current')->assertOk()->assertExactJson(['data' => null]);
});

it('opens the register with its starting cash and shows who opened it and when', function (): void {
    $attributes = ['opening_cash' => 2000.5, 'opened_on' => '2026-12-29', 'opened_at' => '08:55', 'opened_by_name' => 'Claudia Mena',
        'totals' => ['card' => 0, 'transfer' => 0, 'cash' => 0], 'expected_cash' => 2000.5, 'closing' => null];
    $this->actingAs($this->admin)
        ->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 2000.5]))
        ->assertCreated()->assertJsonPath('data.type', 'cash-registers')->assertJsonPath('data.attributes', $attributes);

    $this->getJson('/api/cash-registers/current')->assertOk()->assertJsonPath('data.attributes', $attributes);
});

it('opens with nothing in it', function (): void {
    $this->actingAs($this->admin)->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 0]))
        ->assertCreated()->assertJsonPath('data.attributes.opening_cash', 0);
});

it('asks for the starting cash', function (mixed $cash, string $message): void {
    $this->actingAs($this->admin)->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => $cash]))
        ->assertJsonApiValidationErrors(['opening_cash' => $message]);
    expect(CashRegister::query()->count())->toBe(0);
})->with([
    'nothing' => [null, 'Escribe el fondo inicial. Puede ser 0.'],
    'words' => ['mucho', 'Escribe el fondo inicial. Puede ser 0.'],
    'less than a cent' => [10.505, 'Escribe el fondo inicial. Puede ser 0.'],
    'negative' => [-1, 'De $0 a $1,000,000.'],
    'too much' => [1000001, 'De $0 a $1,000,000.'],
]);

it('keeps only one register open', function (): void {
    CashRegister::factory()->for($this->admin, 'openedBy')->create(['opening_cents' => 200000]);

    $this->actingAs($this->admin)->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 500]))
        ->assertJsonApiValidationErrors(['register' => 'La caja ya está abierta.']);
    expect(CashRegister::query()->count())->toBe(1);
});

it('keeps only one register open also when someone else opened it a moment before', function (): void {
    CashRegister::creating(function (): void {
        if (DB::table('cash_registers')->doesntExist()) {
            DB::table('cash_registers')->insert(['is_open' => true, 'opening_cents' => 100, 'opened_by_id' => $this->admin->id, 'created_at' => now()]);
        }
    });

    $this->actingAs($this->admin)->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 500]))
        ->assertJsonApiValidationErrors(['register' => 'La caja ya está abierta.']);
});

it('opens again after closing', function (): void {
    CashRegister::factory()->for($this->admin, 'openedBy')->closed()->count(2)->create();

    $this->actingAs($this->admin)->getJson('/api/cash-registers/current')->assertExactJson(['data' => null]);
    $this->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 500]))->assertCreated();
});

it('is seen with sales.view and opened with sales.create', function (): void {
    $role = Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web');
    $this->actingAs(userWithRole(Role::Assistant));
    $open = fn () => $this->postJson('/api/cash-registers', document('cash-registers', ['opening_cash' => 500]));
    $this->getJson('/api/cash-registers/current')->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.view');
    $this->getJson('/api/cash-registers/current')->assertOk();
    $open()->assertForbidden();

    app(RolePermissionService::class)->grant($role, 'sales.create');
    $open()->assertCreated();
});
