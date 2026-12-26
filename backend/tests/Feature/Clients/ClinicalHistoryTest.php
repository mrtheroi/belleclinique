<?php

declare(strict_types=1);

use App\Models\Client;
use App\Models\ClinicalHistory;
use App\Modules\Clients\ClinicalHistory\HistoryForm;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Carbon;

it('says there is no clinical history yet', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->getJson('/api/clients/'.$client->id.'/clinical-history')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertExactJson(['data' => null, 'links' => ['self' => url('/api/clients/'.$client->id.'/clinical-history')]]);
});

it('saves the progress of the history as a draft and gives it back', function (): void {
    $client = Client::factory()->create();
    $answers = [
        'hereditary' => ['diabetes' => ['mother', 'paternal_grandparents'], 'cancer' => ['nobody']],
        'questions' => ['smoking' => ['answer' => 'yes', 'details' => ['per_day' => '3']], 'alcohol' => ['answer' => 'no']],
        'reason' => 'Manchas en las mejillas',
    ];
    $this->actingAs(userWithRole(Role::Administrator));

    $saved = $this->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => $answers, 'complete' => false]))
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.api+json');

    $history = $client->clinicalHistory()->sole();
    $saved->assertExactJson([
        'data' => [
            'type' => 'clinical-histories',
            'id' => (string) $history->id,
            'attributes' => [
                'status' => 'draft',
                'answers' => $answers,
                'signed' => false,
                'captured_by' => null,
                'completed_on' => null,
            ],
            'links' => ['self' => url('/api/clients/'.$client->id.'/clinical-history')],
        ],
        'links' => ['self' => url('/api/clients/'.$client->id.'/clinical-history')],
    ]);
    $this->getJson('/api/clients/'.$client->id.'/clinical-history')->assertJsonPath('data.attributes.answers', $answers);
});

function grantHistoryPermissions(string ...$permissions): void
{
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)
            ->grant(Spatie\Permission\Models\Role::findByName(Role::Assistant->value, 'web'), $permission);
    }
}

it('lets a role capture the history only when it can create clinical records', function (): void {
    $client = Client::factory()->create();
    grantHistoryPermissions('records.view');
    $save = fn () => $this->actingAs(userWithRole(Role::Assistant))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['reason' => 'Acné'], 'complete' => false]));

    $save()->assertForbidden();
    expect($client->clinicalHistory()->exists())->toBeFalse();

    grantHistoryPermissions('records.create');
    $save()->assertOk();
});

it('keeps the history away from roles that cannot see clinical records', function (): void {
    $client = Client::factory()->create();
    ClinicalHistory::factory()->for($client)->create();
    grantHistoryPermissions('clients.view');

    $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/clients/'.$client->id.'/clinical-history')->assertForbidden();
    $this->getJson('/api/clients/'.$client->id.'/clinical-history')->assertForbidden();
});

/**
 * Every section of the design answered, as «Guardar historia clínica» needs it.
 *
 * @return array<string, mixed>
 */
function completeHistoryAnswers(array $overrides = []): array
{
    $questions = collect(HistoryForm::QUESTIONS)->map(fn (): array => ['answer' => 'no'])->all();
    $questions['smoking'] = ['answer' => 'yes', 'details' => ['per_day' => '3', 'years' => '5']];

    return [
        'hereditary' => ['diabetes' => ['mother'], 'hypertension' => ['nobody'], 'cancer' => ['father'], 'heart_disease' => ['nobody'], 'cancer_type' => 'De hígado'],
        'questions' => $questions,
        'gyneco' => ['answered' => 'declined'],
        'reason' => 'Manchas en las mejillas',
        ...$overrides,
    ];
}

const SIGNATURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

it('completes the history once the client signs and confirms the summary', function (): void {
    Carbon::setTestNow('2026-12-24 18:30:00');
    $client = Client::factory()->create();
    $assistant = userWithRole(Role::Assistant, ['name' => 'Claudia Mena']);
    grantHistoryPermissions('records.create');

    $this->actingAs($assistant)
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
            'answers' => completeHistoryAnswers(), 'complete' => true, 'signature' => SIGNATURE, 'confirmed' => true,
        ]))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'complete')
        ->assertJsonPath('data.attributes.signed', true)
        ->assertJsonPath('data.attributes.captured_by', 'Claudia Mena')
        ->assertJsonPath('data.attributes.completed_on', '2026-12-24')
        ->assertJsonMissingPath('data.attributes.signature');

    $history = $client->clinicalHistory()->sole();
    expect($history->signature)->toBe(SIGNATURE)
        ->and($history->capturedBy?->is($assistant))->toBeTrue();
});

it('does not complete a history with sections left to answer', function (): void {
    $client = Client::factory()->create(['sex' => 'female']);
    $answers = completeHistoryAnswers(['reason' => '  ', 'gyneco' => []]);
    unset($answers['hereditary']['cancer'], $answers['questions']['alcohol']);
    $answers['questions']['smoking'] = ['answer' => 'yes', 'details' => ['per_day' => '']];

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
            'answers' => $answers, 'complete' => true, 'confirmed' => false,
        ]))
        ->assertJsonApiValidationErrors([
            'answers/hereditary/cancer' => 'Marca una opción en cada enfermedad.',
            'answers/questions/alcohol/answer' => 'Completa este dato.',
            'answers/questions/smoking/details' => 'Completa este dato.',
            'answers/gyneco/answered' => 'Completa este dato.',
            'answers/reason' => 'Completa este dato.',
            'signature' => 'Falta la firma del paciente.',
            'confirmed' => 'Confirma que el paciente leyó el resumen.',
        ]);

    expect($client->clinicalHistory()->exists())->toBeFalse();
});

it('does not ask a man for the gynecological section', function (): void {
    $client = Client::factory()->create(['sex' => 'male']);
    $answers = completeHistoryAnswers();
    unset($answers['gyneco']);

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
            'answers' => $answers, 'complete' => true, 'signature' => SIGNATURE, 'confirmed' => true,
        ]))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'complete');
});

it('does not take «Nadie» together with a relative', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
            'answers' => ['hereditary' => ['diabetes' => ['nobody', 'mother']]], 'complete' => false,
        ]))
        ->assertJsonApiValidationErrors(['answers/hereditary/diabetes' => 'Marca una opción en cada enfermedad.']);
});

it('asks for permission to update clinical records to change a completed history', function (): void {
    $client = Client::factory()->create();
    $history = ClinicalHistory::factory()->for($client)->create([
        'status' => ClinicalHistoryStatus::Complete, 'signature' => SIGNATURE, 'completed_at' => now(),
    ]);
    grantHistoryPermissions('records.create');
    $save = fn () => $this->actingAs(userWithRole(Role::Assistant))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['reason' => 'Otra cosa'], 'complete' => false]));

    $save()->assertForbidden();
    expect($history->fresh()?->answers)->toBe(['reason' => 'Manchas en las mejillas']);

    grantHistoryPermissions('records.update');
    $save()->assertOk()->assertJsonPath('data.attributes.status', 'draft');
});

it('keeps only the questions of the form', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
            'answers' => ['questions' => ['smoking' => ['answer' => 'maybe'], 'tattoos' => ['answer' => 'yes']], 'gyneco' => ['answered' => 'later']],
            'complete' => false,
        ]))
        ->assertUnprocessable()
        ->assertJsonFragment(['pointer' => '/data/attributes/answers/questions'])
        ->assertJsonFragment(['pointer' => '/data/attributes/answers/questions/smoking/answer'])
        ->assertJsonFragment(['pointer' => '/data/attributes/answers/gyneco/answered']);

    expect($client->clinicalHistory()->exists())->toBeFalse();
});

it('verifier P1 never returns the signature on GET of a complete history', function (): void {
    $client = Client::factory()->create();
    ClinicalHistory::factory()->for($client)->create(['status' => ClinicalHistoryStatus::Complete, 'signature' => SIGNATURE, 'completed_at' => now()]);
    $response = $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/clients/'.$client->id.'/clinical-history')
        ->assertOk()->assertJsonPath('data.attributes.signed', true)->assertJsonMissingPath('data.attributes.signature');
    expect($response->getContent())->not->toContain('iVBORw0');
});

it('verifier P2 forbids PUT complete=true on a complete history without records.update and keeps it intact', function (): void {
    $client = Client::factory()->create();
    $history = ClinicalHistory::factory()->for($client)->create(['status' => ClinicalHistoryStatus::Complete, 'signature' => SIGNATURE, 'completed_at' => now()]);
    grantHistoryPermissions('records.view', 'records.create');
    $this->actingAs(userWithRole(Role::Assistant))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
        'answers' => completeHistoryAnswers(), 'complete' => true, 'signature' => SIGNATURE, 'confirmed' => true,
    ]))->assertForbidden()->assertJsonMissing(['answers' => $history->answers]);
    expect($history->fresh()->signature)->toBe(SIGNATURE)->and($history->fresh()->status)->toBe(ClinicalHistoryStatus::Complete);
});

it('verifier P3 forbids PUT without records.create even with records.update', function (): void {
    $client = Client::factory()->create();
    grantHistoryPermissions('records.view', 'records.update');
    $this->actingAs(userWithRole(Role::Assistant))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['reason' => 'x'], 'complete' => false]))->assertForbidden();
    expect($client->clinicalHistory()->exists())->toBeFalse();
});

it('verifier P4 draft save after complete clears signature, completion and captured_by', function (): void {
    $client = Client::factory()->create();
    $history = ClinicalHistory::factory()->for($client)->create(['status' => ClinicalHistoryStatus::Complete, 'signature' => SIGNATURE, 'completed_at' => now(), 'captured_by_id' => userWithRole(Role::Administrator)->id]);
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['reason' => 'y'], 'complete' => false]))
        ->assertOk()->assertJsonPath('data.attributes.status', 'draft')->assertJsonPath('data.attributes.signed', false)->assertJsonPath('data.attributes.captured_by', null)->assertJsonPath('data.attributes.completed_on', null);
    $fresh = $history->fresh();
    expect($fresh->signature)->toBeNull()->and($fresh->captured_by_id)->toBeNull()->and($fresh->completed_at)->toBeNull();
});

it('verifier P5 rejects unknown keys at every level', function (array $answers, string $pointer): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => $answers, 'complete' => false]))
        ->assertUnprocessable()->assertJsonFragment(['pointer' => '/data/attributes/'.$pointer]);
    expect($client->clinicalHistory()->exists())->toBeFalse();
})->with([
    'top' => [['extra' => 'x'], 'answers'],
    'hereditary' => [['hereditary' => ['asthma' => ['mother']]], 'answers/hereditary'],
    'relative' => [['hereditary' => ['diabetes' => ['uncle']]], 'answers/hereditary/diabetes/0'],
    'hereditary not list' => [['hereditary' => ['diabetes' => 'mother']], 'answers/hereditary/diabetes'],
    'detail' => [['questions' => ['smoking' => ['answer' => 'yes', 'details' => ['brand' => 'x']]]], 'answers/questions/smoking/details'],
    'detail on no-detail question' => [['questions' => ['alcohol' => ['answer' => 'yes', 'details' => ['detail' => 'x']]]], 'answers/questions/alcohol/details'],
    'question extra' => [['questions' => ['alcohol' => ['answer' => 'no', 'note' => 'x']]], 'answers/questions/alcohol'],
    'detail array' => [['questions' => ['smoking' => ['answer' => 'yes', 'details' => ['per_day' => ['x']]]]], 'answers/questions/smoking/details/per_day'],
    'gyneco' => [['gyneco' => ['answered' => 'yes', 'bra_size' => 'x']], 'answers/gyneco'],
    'gyneco yes/no' => [['gyneco' => ['answered' => 'yes', 'dysmenorrhea' => 'maybe']], 'answers/gyneco/dysmenorrhea'],
    'assessment' => [['assessment' => ['bmi' => '20']], 'answers/assessment'],
    'duplicate relative' => [['hereditary' => ['diabetes' => ['mother', 'mother']]], 'answers/hereditary/diabetes/0'],
]);

it('verifier P6 rejects a non-PNG signature and an unconfirmed summary', function (): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
        'answers' => completeHistoryAnswers(), 'complete' => true, 'signature' => 'data:image/svg+xml;base64,PHN2Zz4=', 'confirmed' => false,
    ]))->assertUnprocessable()->assertJsonFragment(['pointer' => '/data/attributes/signature'])->assertJsonFragment(['pointer' => '/data/attributes/confirmed']);
    expect($client->clinicalHistory()->exists())->toBeFalse();
});

it('verifier P7 a woman or unknown sex needs the gynecological answer to complete', function (?string $sex): void {
    $client = Client::factory()->create(['sex' => $sex]);
    $answers = completeHistoryAnswers();
    unset($answers['gyneco']);
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
        'answers' => $answers, 'complete' => true, 'signature' => SIGNATURE, 'confirmed' => true,
    ]))->assertJsonApiValidationErrors(['answers/gyneco/answered' => 'Completa este dato.']);
})->with(['female', null]);

it('verifier P8 a yes with whitespace-only details does not complete', function (): void {
    $client = Client::factory()->create(['sex' => 'male']);
    $answers = completeHistoryAnswers();
    $answers['questions']['vascular'] = ['answer' => 'yes', 'details' => ['which' => '   ']];
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', [
        'answers' => $answers, 'complete' => true, 'signature' => SIGNATURE, 'confirmed' => true,
    ]))->assertJsonApiValidationErrors(['answers/questions/vascular/details' => 'Completa este dato.']);
});

it('verifier P9 rejects the wrong document type and ignores body ids for another client', function (): void {
    $client = Client::factory()->create();
    $other = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator));
    $this->putJson('/api/clients/'.$client->id.'/clinical-history', document('clients', ['answers' => ['reason' => 'x'], 'complete' => false]))
        ->assertUnprocessable()->assertJsonFragment(['pointer' => '/data/type']);
    $this->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['reason' => 'x'], 'complete' => false, 'client_id' => $other->id, 'status' => 'complete', 'captured_by_id' => 1], (string) $other->id))
        ->assertOk()->assertJsonPath('data.attributes.status', 'draft');
    expect($other->clinicalHistory()->exists())->toBeFalse()->and($client->clinicalHistory()->sole()->status)->toBe(ClinicalHistoryStatus::Draft);
});

it('verifier P10 403 body for a role without records.view carries no history data', function (): void {
    $client = Client::factory()->create();
    ClinicalHistory::factory()->for($client)->create(['answers' => ['reason' => 'SECRETO']]);
    grantHistoryPermissions('clients.view');
    $body = $this->actingAs(userWithRole(Role::Assistant))->getJson('/api/clients/'.$client->id.'/clinical-history')->assertForbidden()->getContent();
    expect($body)->not->toContain('SECRETO');
});

it('verifier P11 records.create alone cannot read a draft back through PUT', function (): void {
    $client = Client::factory()->create();
    ClinicalHistory::factory()->for($client)->create(['answers' => ['reason' => 'SECRETO']]);
    grantHistoryPermissions('records.create');
    $body = $this->actingAs(userWithRole(Role::Assistant))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => ['light_detail' => 'x'], 'complete' => false]))->getContent();
    expect($body)->not->toContain('SECRETO');
});

it('verifier P12 complete as the string "true" is not taken as completion', function (): void {
    $client = Client::factory()->create();
    $this->actingAs(userWithRole(Role::Administrator))->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => completeHistoryAnswers(), 'complete' => 'true']))
        ->assertUnprocessable()->assertJsonFragment(['pointer' => '/data/attributes/complete']);
});

it('saves the progress of a history opened and left without answers', function (): void {
    $client = Client::factory()->create();

    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/clients/'.$client->id.'/clinical-history', document('clinical-histories', ['answers' => [], 'complete' => false]))
        ->assertOk()
        ->assertJsonPath('data.attributes.status', 'draft')
        ->assertJsonPath('data.attributes.answers', []);
});
