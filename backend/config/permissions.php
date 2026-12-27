<?php

declare(strict_types=1);

/*
 * Grantable modules. Each module adds its own entry; permissions are named "{module}.{action}".
 * Inicio is always visible, and Usuarios and Roles y permisos stay with Administración, so none of them is listed.
 */
return [
    'modules' => [
        ['module' => 'appointments', 'label' => 'Agenda', 'description' => 'Citas y su estado', 'actions' => ['view', 'create', 'update', 'delete']],
        ['module' => 'clients', 'label' => 'Pacientes', 'description' => 'Datos de contacto', 'actions' => ['view', 'create', 'update', 'delete']],
        ['module' => 'records', 'label' => 'Expedientes', 'description' => 'Historia clínica, sesiones, fotos, consentimientos', 'actions' => ['view', 'create', 'update', 'delete']],
        ['module' => 'inventory', 'label' => 'Inventario', 'description' => 'Existencias y movimientos', 'actions' => ['view', 'create', 'update', 'delete']],
        ['module' => 'sales', 'label' => 'Ventas y caja', 'description' => 'Cobros y corte', 'actions' => ['view', 'create', 'update', 'delete']],
        ['module' => 'reports', 'label' => 'Reportes', 'description' => 'Ingresos y desempeño', 'actions' => ['view']],
        ['module' => 'services', 'label' => 'Servicios', 'description' => 'Catálogo, duración y precios', 'actions' => ['view', 'create', 'update']],
    ],
];
