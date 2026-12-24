<?php

declare(strict_types=1);

return [
    'name' => 'Belle Clinique',

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'invitation_expire_days' => 7,

    'initial_admin' => [
        'name' => env('CLINIC_ADMIN_NAME', 'Administrator'),
        'email' => env('CLINIC_ADMIN_EMAIL'),
        'password' => env('CLINIC_ADMIN_PASSWORD'),
    ],
];
