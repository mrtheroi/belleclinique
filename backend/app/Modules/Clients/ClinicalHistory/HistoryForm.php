<?php

declare(strict_types=1);

namespace App\Modules\Clients\ClinicalHistory;

/**
 * The questions of the clinical history (design PantallaHistoria, paper form page 13 and pages 3–5),
 * as the keys its answers are stored under. Labels live in the frontend.
 */
final class HistoryForm
{
    public const array HEREDITARY_DISEASES = ['diabetes', 'hypertension', 'cancer', 'heart_disease'];

    public const array RELATIVES = ['mother', 'father', 'maternal_grandparents', 'paternal_grandparents'];

    public const string NOBODY = 'nobody';

    /**
     * Each yes/no question with the details asked when the answer is yes.
     *
     * @var array<string, list<string>>
     */
    public const array QUESTIONS = [
        // «No patológicos»
        'smoking' => ['per_day', 'years'],
        'passive_smoking' => [],
        'alcohol' => [],
        // «Patológicos»
        'hospitalizations' => ['times', 'diagnosis', 'date'],
        'chronic_diseases' => ['which'],
        'medication' => ['product', 'duration'],
        'autoimmune' => ['which'],
        'obesity' => [],
        'vascular' => ['which'],
        'surgeries' => ['detail'],
        'transfusions' => ['detail'],
        'fractures' => ['detail'],
        // «Luz y medicamentos»
        'phototherapy' => [],
        'led_lights' => [],
        'sulfonamide' => [],
        'tetracycline' => [],
        'phenothiazine' => [],
        // «Enfermedades de la piel»
        'acne' => [],
        'psoriasis' => [],
        'dermatitis' => [],
        'herpes' => [],
        'skin_allergies' => [],
        'impetigo' => [],
        'skin_cancer' => [],
        // «Médico estéticos»
        'botox' => ['product', 'date', 'zone'],
        'fillers' => ['kind', 'product', 'date', 'zone'],
        'peeling' => ['product', 'date', 'zone'],
        'laser' => ['product', 'date', 'zone'],
    ];

    public const array GYNECO_ANSWERED = ['yes', 'not_applicable', 'declined'];

    public const array GYNECO_YES_NO = ['regular_cycles', 'polymenorrhea', 'hypermenorrhea', 'dysmenorrhea'];

    public const array GYNECO_TEXT = [
        'menarche', 'last_period', 'rhythm', 'ivsa', 'partners', 'pregnancies', 'births', 'abortions', 'cesareans',
        'last_cytology', 'cytology_result', 'contraception',
    ];

    public const array ASSESSMENT = ['weight', 'height', 'blood_pressure', 'heart_rate', 'temperature', 'exam', 'diagnosis', 'plan'];
}
