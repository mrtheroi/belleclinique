<?php

use App\Models\User;
use App\Modules\Users\Enums\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Assert;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

/**
 * @param  array<string, mixed>  $attributes
 */
function userWithRole(Role $role, array $attributes = []): User
{
    $user = User::factory()->create($attributes);
    $user->assignRole($role->value);

    return $user;
}

/*
 * Asserts JSON:API validation errors: each field maps to the message expected for it,
 * found by its body pointer (/data/attributes/{field}) or its route parameter.
 */
TestResponse::macro('assertJsonApiValidationErrors', function (array $expected): TestResponse {
    /** @var TestResponse $this */
    $this->assertUnprocessable()->assertHeader('Content-Type', 'application/vnd.api+json');
    $errors = collect($this->json('errors'));

    foreach ($expected as $field => $message) {
        $found = $errors->contains(fn (array $error): bool => $error['detail'] === $message
            && (($error['source']['pointer'] ?? null) === '/data/attributes/'.$field || ($error['source']['parameter'] ?? null) === $field));

        Assert::assertTrue($found, "No JSON:API error for [{$field}] with [{$message}]. Errors: ".json_encode($errors));
    }

    return $this;
});

/**
 * A JSON:API request document.
 *
 * @param  array<string, mixed>  $attributes
 * @return array{data: array<string, mixed>}
 */
function document(string $type, array $attributes, int|string|null $id = null): array
{
    return ['data' => [
        'type' => $type,
        ...($id === null ? [] : ['id' => (string) $id]),
        'attributes' => $attributes,
    ]];
}

/**
 * @return array<string, mixed>
 */
function clientAttributes(array $overrides = []): array
{
    return [
        'name' => 'Lucía Fernández Ortiz',
        'sex' => 'female',
        'birth_date' => '1990-05-14',
        'marital_status' => 'married',
        'occupation' => 'Contadora',
        'language' => 'Español',
        'religion' => 'Católica',
        'address' => 'Av. Juárez 120, Col. Centro',
        'has_allergies' => true,
        'allergies' => 'Penicilina',
        'phone' => '5512345678',
        'email' => 'lucia@example.com',
        ...$overrides,
    ];
}

/**
 * Charges the filler of the test to its client, or what the changes say.
 *
 * @param  array<string, mixed>  $changes
 */
function charge(array $changes = [], ?User $actor = null): TestResponse
{
    $test = test();

    return $test->actingAs($actor ?? $test->admin)->postJson('/api/sales', document('sales', [
        'key' => (string) Str::uuid(),
        'client_id' => (string) $test->client->id,
        'payment_method' => 'card',
        'discount_percent' => 0,
        'total' => 5800,
        'lines' => [['service_id' => (string) $test->filler->id, 'quantity' => 1]],
        ...$changes,
    ]));
}
