<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Users\Enums\Role;

/**
 * @return array<string, mixed>
 */
function queryOf(?string $url): array
{
    parse_str((string) parse_url((string) $url, PHP_URL_QUERY), $query);

    return $query;
}

beforeEach(function (): void {
    $this->admin = userWithRole(Role::Administrator);
    User::factory()->count(3)->create();
    User::factory()->create(['is_active' => false]);
});

it('pages the users list and describes the page in meta and links', function (): void {
    $response = $this->actingAs($this->admin)
        ->getJson('/api/users?page[number]=2&page[size]=2')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.page', ['current_page' => 2, 'per_page' => 2, 'from' => 3, 'to' => 4, 'total' => 5, 'last_page' => 3])
        ->assertJsonPath('meta.active', 4);

    expect(queryOf($response->json('links.first')))->toEqual(['page' => ['number' => '1', 'size' => '2']])
        ->and(queryOf($response->json('links.prev')))->toEqual(['page' => ['number' => '1', 'size' => '2']])
        ->and(queryOf($response->json('links.next')))->toEqual(['page' => ['number' => '3', 'size' => '2']])
        ->and(queryOf($response->json('links.last')))->toEqual(['page' => ['number' => '3', 'size' => '2']])
        ->and($response->json('links.self'))->toBe(url('/api/users?page%5Bnumber%5D=2&page%5Bsize%5D=2'));
});

it('starts on the first page with 25 users per page', function (): void {
    $this->actingAs($this->admin)
        ->getJson('/api/users')
        ->assertOk()
        ->assertJsonPath('meta.page', ['current_page' => 1, 'per_page' => 25, 'from' => 1, 'to' => 5, 'total' => 5, 'last_page' => 1])
        ->assertJsonPath('links.prev', null)
        ->assertJsonPath('links.next', null);
});

it('rejects a page size outside 1 to 100', function (string $size): void {
    $this->actingAs($this->admin)
        ->getJson('/api/users?page[size]='.$size)
        ->assertUnprocessable()
        ->assertJsonPath('errors.0.detail', 'El tamaño de página debe estar entre 1 y 100.')
        ->assertJsonPath('errors.0.source', ['parameter' => 'page[size]']);
})->with(['0', '101', 'muchos']);
