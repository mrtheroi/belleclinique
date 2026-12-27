<?php

declare(strict_types=1);

use App\Modules\Users\Enums\Role;

it('lists every grantable module with its permissions for the administrator', function (): void {
    $all = ['view', 'create', 'update', 'delete'];

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/permissions')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson(['links' => ['self' => url('/api/permissions')], 'data' => [
            ['type' => 'permission-modules', 'id' => 'appointments', 'attributes' => ['label' => 'Agenda', 'description' => 'Citas y su estado', 'actions' => $all]],
            ['type' => 'permission-modules', 'id' => 'clients', 'attributes' => ['label' => 'Pacientes', 'description' => 'Datos de contacto', 'actions' => $all]],
            ['type' => 'permission-modules', 'id' => 'records', 'attributes' => ['label' => 'Expedientes', 'description' => 'Historia clínica, sesiones, fotos, consentimientos', 'actions' => $all]],
            ['type' => 'permission-modules', 'id' => 'inventory', 'attributes' => ['label' => 'Inventario', 'description' => 'Existencias y movimientos', 'actions' => $all]],
            ['type' => 'permission-modules', 'id' => 'sales', 'attributes' => ['label' => 'Ventas y caja', 'description' => 'Cobros y corte', 'actions' => $all]],
            ['type' => 'permission-modules', 'id' => 'reports', 'attributes' => ['label' => 'Reportes', 'description' => 'Ingresos y desempeño', 'actions' => ['view']]],
            ['type' => 'permission-modules', 'id' => 'services', 'attributes' => ['label' => 'Servicios', 'description' => 'Catálogo, duración y precios', 'actions' => ['view', 'create', 'update']]],
        ]]);
});

it('keeps the catalog away from a user without the Administración role', function (): void {
    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/permissions')->assertForbidden();
});
