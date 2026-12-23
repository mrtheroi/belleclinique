<?php

declare(strict_types=1);

namespace App\Modules\Users\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

final class UserInvitation extends Notification
{
    public function __construct(private readonly string $token) {}

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $url = rtrim(config()->string('clinic.frontend_url'), '/').'/invitacion?'.http_build_query([
            'token' => $this->token,
            'email' => $notifiable->email,
        ]);

        return (new MailMessage)
            ->subject('Te invitaron a Belle Clinique')
            ->greeting('Hola, '.$notifiable->name)
            ->line('Ya tienes una cuenta en el sistema de Belle Clinique. Crea tu contraseña para entrar.')
            ->action('Crear mi contraseña', $url)
            ->line('El enlace vence en '.config()->integer('clinic.invitation_expire_days').' días.');
    }
}
