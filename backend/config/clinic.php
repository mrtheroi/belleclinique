<?php

declare(strict_types=1);

return [
    'initial_admin' => [
        'name' => env('CLINIC_ADMIN_NAME', 'Administrator'),
        'email' => env('CLINIC_ADMIN_EMAIL'),
        'password' => env('CLINIC_ADMIN_PASSWORD'),
    ],
];
