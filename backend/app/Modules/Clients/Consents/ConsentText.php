<?php

declare(strict_types=1);

namespace App\Modules\Clients\Consents;

use App\Models\Client;
use App\Models\User;
use App\Modules\Clients\Enums\ConsentKind;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * The wording of the clinic's paper consents (pages 6 to 8 of its clinical history), filled in for one patient.
 */
final readonly class ConsentText
{
    private const string PURPOSE = 'Estoy aceptando que el objetivo fundamental es tratar de mejorar mi salud física y mental, evitando al máximo los posibles riesgos y complicaciones en el procedimiento realizado.';

    private const string COMPLICATIONS = 'Estoy informado(a) y consciente de que en algunos casos, al realizarse los procedimientos, pueden presentarse complicaciones, haciéndose hincapié en que pueden derivarse de condiciones previas del organismo, así como posibles alergias a medicamentos, materiales de sutura u otros elementos utilizados para la atención.';

    public string $title;

    public string $text;

    /** The moment whose date the text carries: the one it is signed at. */
    public Carbon $writtenAt;

    /**
     * @param  array<string, string>  $details  what the consent of that kind asks for
     */
    public function __construct(ConsentKind $kind, array $details, Client $client, User $capturer)
    {
        $this->writtenAt = now();
        $this->title = match ($kind) {
            ConsentKind::Procedure => 'Procedimiento: '.$details['procedure'],
            ConsentKind::Photos => 'Toma y uso de fotografías',
            ConsentKind::Product => 'Colocación de producto: '.$details['treatment'],
        };
        $this->text = implode("\n\n", [
            'Consentimiento informado',
            'Fecha: '.$this->writtenAt->copy()->setTimezone(Client::clinicTimezone())->format('d/m/Y'),
            ...match ($kind) {
                ConsentKind::Procedure => $this->procedure($details['procedure']),
                ConsentKind::Photos => $this->photos($details['use'], $details['face'], $client, $capturer),
                ConsentKind::Product => $this->product($details['treatment'], $details['product'], $details['zones']),
            },
            'Nombre del paciente: '.Str::squish($client->name),
        ]);
    }

    /**
     * What the person read, to tell whether it is still the text about to be signed.
     */
    public function hash(): string
    {
        return hash('sha256', $this->text);
    }

    public static function physicianIsKnown(): bool
    {
        return filled(config('clinic.physician.name')) && filled(config('clinic.physician.license'));
    }

    /**
     * @return list<string>
     */
    private function procedure(string $procedure): array
    {
        return [
            'En pleno uso de mis facultades y en ejercicio de mi capacidad legal, declaro lo siguiente:',
            "Expreso mi libre voluntad para la realización de: $procedure.",
            'Que el médico '.$this->physician().' me ha proporcionado la información completa con respecto a la patología, de forma amplia, precisa y suficiente, en lenguaje claro y sencillo, haciéndome saber los posibles riesgos y complicaciones.',
            "Autorizo el procedimiento: $procedure.",
            self::PURPOSE,
            self::COMPLICATIONS,
        ];
    }

    /**
     * @return list<string>
     */
    private function photos(string $use, string $face, Client $client, User $capturer): array
    {
        $clinic = config()->string('clinic.name');
        // A line break would start another paragraph.
        $patient = Str::squish($client->name);

        return [
            "Yo, $patient, autorizo a la clínica $clinic y a su personal autorizado a tomar fotografías de mi persona antes, durante y después de los tratamientos médicos/estéticos que se me realicen.",
            'Se me ha explicado que:',
            'Las fotografías serán utilizadas con fines clínicos (seguimiento médico), y también educativos o promocionales, si así lo autorizo más abajo.',
            'Las imágenes podrán incluir partes de mi cuerpo o rostro, según el tratamiento recibido.',
            'Estas fotos podrán ser publicadas en medios digitales (redes sociales, sitio web, presentaciones, etc.) solo si yo lo autorizo expresamente.',
            'Autorización:',
            $use === 'clinical'
                ? 'Solo autorizo la toma de fotografías para fines clínicos y de expediente.'
                : 'Autorizo además el uso de las fotografías con fines promocionales (redes sociales, sitio web, etc.).',
            $face === 'shown'
                ? 'Autorizo que se muestre mi rostro completo en dichas imágenes.'
                : 'No autorizo que se muestre mi rostro completo (se puede cubrir o difuminar).',
            'Declaro que he leído y comprendido este consentimiento, y firmo libre y voluntariamente.',
            'Responsable de la clínica: '.Str::squish($capturer->name).', '.$capturer->getRoleNames()->implode(', '),
        ];
    }

    /**
     * @return list<string>
     */
    private function product(string $treatment, string $product, string $zones): array
    {
        $physician = $this->physician();

        return [
            "Por medio del presente documento, manifiesto que he sido debidamente informado(a) por el profesional $physician sobre la aplicación del siguiente tratamiento estético: $treatment.",
            "Nombre del producto a aplicar: $product.",
            "Zona(s) a tratar: $zones.",
            "Expreso mi libre voluntad para la colocación del producto: $product.",
            "Que el médico $physician me ha proporcionado la información completa con respecto a la colocación del producto, de forma amplia, precisa y suficiente, en lenguaje claro y sencillo, haciéndome saber los posibles riesgos y complicaciones.",
            "Autorizo la colocación del producto: $product.",
            self::PURPOSE,
            self::COMPLICATIONS,
        ];
    }

    private function physician(): string
    {
        return sprintf('%s, con número de cédula profesional %s,', config()->string('clinic.physician.name'), config()->string('clinic.physician.license'));
    }
}
