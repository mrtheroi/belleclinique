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
            'signature' => 'Falta la firma del cliente.',
            'confirmed' => 'Confirma que el cliente leyó el resumen.',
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
