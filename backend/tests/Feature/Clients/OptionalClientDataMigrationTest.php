<?php

declare(strict_types=1);

use Illuminate\Support\Facades\DB;

it('keeps the clients registered before the new form, turning their allergy text into the yes/no answer', function (): void {
    $migration = require database_path('migrations/2026_12_24_120000_make_client_data_optional.php');
    $migration->down();
    $row = fn (string $name, string $allergies) => [
        'name' => $name, 'search_name' => mb_strtolower($name), 'birth_date' => '1990-05-14', 'marital_status' => 'married',
        'occupation' => 'Contadora', 'language' => 'Español', 'religion' => 'Católica', 'address' => 'Centro',
        'allergies' => $allergies, 'phone' => '5512345678', 'email' => 'a@example.com', 'created_at' => now(), 'updated_at' => now(),
    ];
    DB::table('clients')->insert([$row('Ana Uno', 'Penicilina'), $row('Ana Dos', 'Ninguna'), $row('Ana Tres', 'niega.')]);

    $migration->up();

    expect(DB::table('clients')->orderBy('id')->get(['name', 'sex', 'has_allergies', 'allergies'])->map(fn ($r) => (array) $r)->all())->toBe([
        ['name' => 'Ana Uno', 'sex' => null, 'has_allergies' => 1, 'allergies' => 'Penicilina'],
        ['name' => 'Ana Dos', 'sex' => null, 'has_allergies' => 0, 'allergies' => null],
        ['name' => 'Ana Tres', 'sex' => null, 'has_allergies' => 0, 'allergies' => null],
    ]);
});
