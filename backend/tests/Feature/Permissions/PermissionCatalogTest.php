<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;

it('lists every grantable module with its permissions for the administrator', function (): void {
    $all = ['view', 'create', 'update', 'delete'];

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/permissions')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['module' => 'appointments', 'label' => 'Agenda', 'description' => 'Citas y su estado', 'actions' => $all],
            ['module' => 'clients', 'label' => 'Clientes', 'description' => 'Datos de contacto', 'actions' => $all],
            ['module' => 'records', 'label' => 'Expedientes', 'description' => 'Historia clínica, sesiones, fotos, consentimientos', 'actions' => $all],
            ['module' => 'inventory', 'label' => 'Inventario', 'description' => 'Existencias y movimientos', 'actions' => $all],
            ['module' => 'sales', 'label' => 'Ventas y caja', 'description' => 'Cobros y corte', 'actions' => $all],
            ['module' => 'reports', 'label' => 'Reportes', 'description' => 'Ingresos y desempeño', 'actions' => ['view']],
        ]]);
});

it('keeps the catalog away from a user without the Administración role', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/permissions')->assertForbidden();
});
