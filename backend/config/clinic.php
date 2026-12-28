<?php

declare(strict_types=1);

return [
    'name' => 'Belle Clinique',

    /*
     * The clinic's own clock: calendar dates (registration day, today, ages) follow it,
     * while timestamps stay stored in UTC.
     */
    'timezone' => env('CLINIC_TIMEZONE', 'America/Mexico_City'),

    /*
     * Who informs the patient, as the procedure and product consents print it. Real values never go in the code.
     */
    'physician' => [
        'name' => env('CLINIC_PHYSICIAN_NAME'),
        'license' => env('CLINIC_PHYSICIAN_LICENSE'),
    ],

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'invitation_expire_days' => 7,

    'initial_admin' => [
        'name' => env('CLINIC_ADMIN_NAME', 'Administrator'),
        'email' => env('CLINIC_ADMIN_EMAIL'),
        'password' => env('CLINIC_ADMIN_PASSWORD'),
    ],
];
