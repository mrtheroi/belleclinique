<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;

beforeEach(function (): void {
    $this->admin = User::factory()->create(['name' => 'Adriana Belmonte']);
    $this->admin->assignRole(Role::Administrator->value);
    $this->assistant = User::factory()->create(['name' => 'Claudia Mena', 'email' => 'claudia@belleclinique.test']);
    $this->assistant->assignRole(Role::Assistant->value);
});

it('changes the role of another user', function (): void {
    $this->actingAs($this->admin)
        ->patchJson("/api/users/{$this->assistant->id}", document('users', ['role' => 'Administración'], $this->assistant->id))
        ->assertOk()
        ->assertJsonPath('data.id', (string) $this->assistant->id);

    expect($this->assistant->fresh()?->getRoleNames()->all())->toBe(['Administración']);
});

it('suspends and restores the access of another user, keeping the account', function (): void {
    $this->actingAs($this->admin)
        ->patchJson("/api/users/{$this->assistant->id}", document('users', ['is_active' => false], $this->assistant->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'inactive');
    expect($this->assistant->fresh()?->is_active)->toBeFalse()
        ->and($this->assistant->fresh()?->getRoleNames()->all())->toBe(['Asistente']);

    $this->actingAs($this->admin)
        ->patchJson("/api/users/{$this->assistant->id}", document('users', ['is_active' => true], $this->assistant->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'active');
    expect($this->assistant->fresh()?->is_active)->toBeTrue();
});

it('does not let anyone remove their own access or change their own role', function (array $input, string $field): void {
    $this->actingAs($this->admin)
        ->patchJson("/api/users/{$this->admin->id}", document('users', $input, $this->admin->id))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors([$field => 'Nadie puede quitarse el acceso a sí mismo.']);

    $admin = $this->admin->fresh();
    expect($admin?->is_active)->toBeTrue()
        ->and($admin?->getRoleNames()->all())->toBe(['Administración']);
})->with([
    'suspend own access' => [['is_active' => false], 'is_active'],
    'change own role' => [['role' => 'Asistente'], 'role'],
]);

it('explains an invalid change', function (array $input, string $field, string $message): void {
    $this->actingAs($this->admin)
        ->patchJson("/api/users/{$this->assistant->id}", document('users', $input, $this->assistant->id))
        ->assertUnprocessable()
        ->assertJsonApiValidationErrors([$field => $message]);

    expect($this->assistant->fresh()?->getRoleNames()->all())->toBe(['Asistente']);
})->with([
    'unknown role' => [['role' => 'Recepción'], 'role', 'Elige un rol.'],
    'access is not yes or no' => [['is_active' => 'tal vez'], 'is_active', 'Indica si tiene acceso.'],
]);

it('forbids changes to a user without the Administración role', function (): void {
    $this->actingAs($this->assistant)
        ->patchJson("/api/users/{$this->admin->id}", document('users', ['is_active' => false], $this->admin->id))
        ->assertForbidden();

    expect($this->admin->fresh()?->is_active)->toBeTrue();
});

it('tells the list that a suspended invitee has no access, apart from the pending invitation', function (): void {
    $invitee = userWithRole(Role::Assistant, ['password' => null]);
    $this->actingAs(userWithRole(Role::Administrator));

    $this->patchJson("/api/users/{$invitee->id}", document('users', ['is_active' => false], $invitee->id))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'invited')
        ->assertJsonPath('data.attributes.is_active', false);
});
