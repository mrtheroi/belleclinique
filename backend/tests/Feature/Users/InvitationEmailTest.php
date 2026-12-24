<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Notifications\UserInvitation;

function renderInvitationEmail(): string
{
    config(['app.name' => 'Laravel']);
    $user = User::factory()->make(['name' => 'Paola Ríos', 'email' => 'paola@belleclinique.test']);

    return (string) (new UserInvitation('abc123'))->toMail($user)->render();
}

it('shows only the clinic brand, never the framework', function (): void {
    $html = renderInvitationEmail();

    expect($html)
        ->not->toContain('Laravel')
        ->not->toContain('Regards')
        ->toContain('Belle Clinique');
});

it('explains in Spanish how to open the link when the button does not work', function (): void {
    $html = renderInvitationEmail();

    expect($html)
        ->not->toContain('having trouble')
        ->toContain('Si el botón «Crear mi contraseña» no funciona');
});
