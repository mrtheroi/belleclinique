<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Permissions\Services\PermissionCatalog;
use App\Modules\Users\Enums\Role;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role as RoleModel;

function verifierAssistantRole(): RoleModel
{
    return RoleModel::findByName(Role::Assistant->value, 'web');
}

function verifierAdminRole(): RoleModel
{
    return RoleModel::findByName(Role::Administrator->value, 'web');
}

// ---- Privilege boundaries (foundation S3/S4, json-api S4) ----

it('keeps the new show endpoints and the permissions API away from an assistant', function (string $method, string $uri): void {
    $assistant = userWithRole(Role::Assistant);
    $other = userWithRole(Role::Administrator);
    $uri = str_replace(['{user}', '{role}'], [(string) $other->id, (string) verifierAssistantRole()->id], $uri);

    $this->actingAs($assistant)->json($method, $uri)
        ->assertForbidden()
        ->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('errors.0.status', '403');
    expect(verifierAssistantRole()->fresh()->permissions)->toHaveCount(0);
})->with([
    ['GET', '/api/users/{user}'],
    ['GET', '/api/roles/{role}'],
    ['GET', '/api/roles'],
    ['GET', '/api/permissions'],
    ['PUT', '/api/roles/{role}/permissions/clients.view'],
    ['DELETE', '/api/roles/{role}/permissions/clients.view'],
    ['PATCH', '/api/users/{user}'],
]);

it('answers a guest with 401 on the new show endpoints', function (string $uri): void {
    $user = userWithRole(Role::Administrator);
    $uri = str_replace(['{user}', '{role}'], [(string) $user->id, (string) verifierAssistantRole()->id], $uri);

    $this->getJson($uri)->assertUnauthorized()->assertJsonPath('errors.0.status', '401');
})->with(['/api/users/{user}', '/api/roles/{role}', '/api/roles', '/api/permissions']);

it('never lets anyone edit the Administración role', function (string $method): void {
    $admin = userWithRole(Role::Administrator);

    $this->actingAs($admin)->json($method, '/api/roles/'.verifierAdminRole()->id.'/permissions/clients.view')
        ->assertUnprocessable()
        ->assertExactJson(['errors' => [[
            'status' => '422', 'title' => 'Unprocessable Content',
            'detail' => 'Administración siempre tiene acceso completo.', 'source' => ['parameter' => 'role'],
        ]]]);
    expect(verifierAdminRole()->fresh()->permissions)->toHaveCount(0);
})->with(['PUT', 'DELETE']);

it('refuses permissions outside the catalog and creates none', function (string $permission): void {
    $admin = userWithRole(Role::Administrator);
    $before = Permission::query()->count();

    $this->actingAs($admin)->putJson('/api/roles/'.verifierAssistantRole()->id.'/permissions/'.$permission)
        ->assertJsonApiValidationErrors(['permission' => 'Ese permiso no existe.']);

    expect(Permission::query()->count())->toBe($before)
        ->and(verifierAssistantRole()->fresh()->permissions)->toHaveCount(0);
})->with(['users.view', 'roles.update', 'reports.create', 'clients', 'clients.view.extra', 'CLIENTS.VIEW', 'inicio.view']);

it('grant implies view and takes effect at once for the role users', function (): void {
    Route::middleware(['api', 'auth:sanctum', 'can:clients.update'])->get('/api/test/clients-update', fn () => response()->json(['ok' => true]));
    $admin = userWithRole(Role::Administrator);
    $assistant = userWithRole(Role::Assistant);

    expect($assistant->can('clients.update'))->toBeFalse();

    $this->actingAs($admin)->putJson('/api/roles/'.verifierAssistantRole()->id.'/permissions/clients.update')
        ->assertOk()
        ->assertJsonPath('data.type', 'roles')
        ->assertJsonPath('data.attributes.permissions', ['clients.view', 'clients.update']);

    $fresh = User::query()->findOrFail($assistant->id);
    expect($fresh->can('clients.update'))->toBeTrue()
        ->and($fresh->can('clients.view'))->toBeTrue();
    $this->actingAs($fresh)->getJson('/api/me')->assertJsonPath('data.attributes.permissions', ['clients.view', 'clients.update']);
    $this->actingAs($fresh)->getJson('/api/test/clients-update')->assertOk();
});

it('revoking view removes the module and nothing else', function (): void {
    $admin = userWithRole(Role::Administrator);
    $role = verifierAssistantRole();
    foreach (['clients.update', 'clients.delete', 'reports.view'] as $permission) {
        $this->actingAs($admin)->putJson('/api/roles/'.$role->id.'/permissions/'.$permission)->assertOk();
    }

    $this->actingAs($admin)->deleteJson('/api/roles/'.$role->id.'/permissions/clients.view')
        ->assertOk()
        ->assertJsonPath('data.attributes.permissions', ['reports.view']);

    $assistant = userWithRole(Role::Assistant);
    expect($assistant->can('clients.delete'))->toBeFalse()->and($assistant->can('reports.view'))->toBeTrue();
});

it('gives the administrator every ability and the assistant none by default', function (): void {
    $admin = userWithRole(Role::Administrator);
    $assistant = userWithRole(Role::Assistant);

    expect($admin->can('anything.later'))->toBeTrue()
        ->and($assistant->can('clients.view'))->toBeFalse();
    $this->actingAs($admin)->getJson('/api/me')
        ->assertJsonPath('data.attributes.permissions', app(PermissionCatalog::class)->names());
    $this->actingAs($assistant)->getJson('/api/me')->assertJsonPath('data.attributes.permissions', []);
});

it('answers a missing role with 404', function (): void {
    $this->actingAs(userWithRole(Role::Administrator))
        ->putJson('/api/roles/99999/permissions/clients.view')
        ->assertNotFound()->assertJsonPath('errors.0.status', '404');
});

// ---- Error documents (json-api S5) ----

it('hides internals of a 500 even with debug on', function (): void {
    config(['app.debug' => true]);
    Route::middleware('api')->get('/api/test/boom', fn () => throw new RuntimeException('SQLSTATE secret details'));

    $response = $this->getJson('/api/test/boom')->assertStatus(500)->assertHeader('Content-Type', 'application/vnd.api+json');

    expect($response->getContent())->not->toContain('secret')->not->toContain('trace')->not->toContain('.php');
    $response->assertExactJson(['errors' => [['status' => '500', 'title' => 'Internal Server Error', 'detail' => 'Server Error']]]);
});

it('gives 405 for a wrong method and 401 even with a plain JSON accept', function (): void {
    $this->getJson('/api/login')->assertStatus(405)->assertHeader('Content-Type', 'application/vnd.api+json')
        ->assertJsonPath('errors.0.title', 'Method Not Allowed');
    $this->get('/api/me', ['Accept' => 'application/vnd.api+json'])->assertUnauthorized()
        ->assertHeader('Content-Type', 'application/vnd.api+json');
});

it('sends Retry-After as seconds with the 429 document', function (): void {
    $user = User::factory()->create(['email' => 'ana@belleclinique.test']);
    foreach (range(1, 3) as $attempt) {
        $this->postJson('/api/login', document('sessions', ['email' => $user->email, 'password' => 'wrong']))->assertUnprocessable();
    }

    $response = $this->postJson('/api/login', document('sessions', ['email' => $user->email, 'password' => 'password']))
        ->assertStatus(429)->assertHeader('Content-Type', 'application/vnd.api+json');
    expect((int) $response->headers->get('Retry-After'))->toBeGreaterThan(0)->toBeLessThanOrEqual(60)
        ->and($response->json('errors'))->toHaveCount(1);
});

// ---- Request documents (json-api S6) ----

it('rejects a body that is not a document of the right type', function (mixed $body): void {
    $this->actingAs(userWithRole(Role::Administrator))->postJson('/api/users', $body)
        ->assertUnprocessable()
        ->assertExactJson(['errors' => [[
            'status' => '422', 'title' => 'Unprocessable Content',
            'detail' => 'El documento debe ser de tipo «users».', 'source' => ['pointer' => '/data/type'],
        ]]]);
    expect(User::query()->count())->toBe(1);
})->with([
    'flat body' => [['name' => 'Ana', 'email' => 'ana@x.test', 'role' => 'Asistente']],
    'wrong type' => [document('sessions', ['name' => 'Ana', 'email' => 'ana@x.test', 'role' => 'Asistente'])],
    'data is a string' => [['data' => 'users']],
    'empty' => [[]],
]);

it('rejects a PATCH whose id is not the one in the URL, nothing changes', function (mixed $id): void {
    $admin = userWithRole(Role::Administrator);
    $target = userWithRole(Role::Assistant);
    $body = ['data' => ['type' => 'users', 'attributes' => ['is_active' => false], ...($id === null ? [] : ['id' => $id])]];

    $this->actingAs($admin)->patchJson('/api/users/'.$target->id, $body)
        ->assertUnprocessable()->assertJsonPath('errors.0.source.pointer', '/data/id');
    expect($target->fresh()->is_active)->toBeTrue();
})->with(['missing' => [null], 'other user' => ['999'], 'number instead of string' => [2]]);

it('ignores attributes that are not allowed (no mass assignment)', function (): void {
    $admin = userWithRole(Role::Administrator);
    $target = userWithRole(Role::Assistant, ['email' => 'ana@belleclinique.test', 'name' => 'Ana']);
    $hash = $target->password;

    $this->actingAs($admin)->patchJson('/api/users/'.$target->id, document('users', [
        'is_active' => false, 'email' => 'evil@x.test', 'name' => 'Evil', 'password' => 'secret123', 'id' => 1,
    ], $target->id))->assertOk()->assertJsonPath('data.attributes.status', 'inactive');

    $fresh = $target->fresh();
    expect($fresh->email)->toBe('ana@belleclinique.test')->and($fresh->name)->toBe('Ana')->and($fresh->password)->toBe($hash);
});

it('reads a body sent as application/vnd.api+json', function (): void {
    $user = User::factory()->create(['email' => 'ana@belleclinique.test']);

    $response = $this->call('POST', '/api/login', [], [], [], [
        'HTTP_ORIGIN' => 'http://localhost', 'CONTENT_TYPE' => 'application/vnd.api+json', 'HTTP_ACCEPT' => 'application/vnd.api+json',
    ], json_encode(document('sessions', ['email' => $user->email, 'password' => 'password'])));

    $response->assertOk()->assertHeader('Content-Type', 'application/vnd.api+json')->assertJsonPath('data.type', 'users');
});

it('never leaks secrets in /me and login and gives string ids', function (): void {
    $user = userWithRole(Role::Assistant, ['email' => 'ana@belleclinique.test', 'remember_token' => 'tok123']);

    foreach ([
        $this->withHeader('Origin', 'http://localhost')->postJson('/api/login', document('sessions', ['email' => $user->email, 'password' => 'password'])),
        $this->actingAs($user)->getJson('/api/me?include=roles'),
    ] as $response) {
        $response->assertOk()->assertHeader('Content-Type', 'application/vnd.api+json');
        expect($response->json('data.id'))->toBe((string) $user->id)
            ->and($response->getContent())->not->toContain('password')->not->toContain('tok123')->not->toContain('$2y$')
            ->and(array_keys($response->json('data.attributes')))->toBe(['name', 'email', 'permissions'])
            ->and($response->json('data.links.self'))->toBe(route('users.show', $user))
            ->and($response->json('links.self'))->toBeString();
    }
});

it('links each user and role to a resolvable self endpoint', function (): void {
    $admin = userWithRole(Role::Administrator);
    $list = $this->actingAs($admin)->getJson('/api/users?include=roles')->assertOk();

    $this->actingAs($admin)->getJson($list->json('data.0.links.self'))->assertOk()->assertJsonPath('data.id', (string) $admin->id);
    $this->actingAs($admin)->getJson($list->json('included.0.links.self'))->assertOk()->assertJsonPath('data.type', 'roles');
    expect($list->json('data.0.relationships.roles.data'))->toEqual([['type' => 'roles', 'id' => (string) verifierAdminRole()->id]])
        ->and($list->json('links.self'))->toBe(url('/api/users?include=roles'));
});

it('validates page bounds', function (string $query, string $parameter): void {
    $this->actingAs(userWithRole(Role::Administrator))->getJson('/api/users?'.$query)
        ->assertUnprocessable()->assertJsonPath('errors.0.source.parameter', $parameter);
})->with([
    ['page[size]=0', 'page[size]'], ['page[size]=101', 'page[size]'], ['page[size]=abc', 'page[size]'],
    ['page[number]=0', 'page[number]'], ['page[number]=-1', 'page[number]'], ['page=3', 'page'],
]);

it('counts meta.active with the status rules and keeps page[size] in the links', function (): void {
    $admin = userWithRole(Role::Administrator);
    userWithRole(Role::Assistant, ['password' => null]);                       // invited
    userWithRole(Role::Assistant, ['password' => null, 'is_active' => false]); // invited and suspended
    userWithRole(Role::Assistant, ['is_active' => false]);                     // inactive
    userWithRole(Role::Assistant);                                             // active

    $page1 = $this->actingAs($admin)->getJson('/api/users?include=roles&page[size]=2')->assertOk();
    $page1->assertJsonPath('meta.page', ['current_page' => 1, 'per_page' => 2, 'from' => 1, 'to' => 2, 'total' => 5, 'last_page' => 3])
        ->assertJsonPath('meta.active', 3)
        ->assertJsonPath('links.prev', null);
    $next = $page1->json('links.next');
    expect(urldecode($next))->toContain('page[size]=2')->toContain('page[number]=2')
        ->and(urldecode($page1->json('links.last')))->toContain('page[number]=3');

    $page3 = $this->actingAs($admin)->getJson('/api/users?include=roles&page[size]=2&page[number]=3')->assertOk();
    expect($page3->json('data'))->toHaveCount(1)->and($page3->json('links.next'))->toBeNull();

    $beyond = $this->actingAs($admin)->getJson('/api/users?page[number]=9')->assertOk();
    expect($beyond->json('data'))->toBe([])->and($beyond->json('meta.page.total'))->toBe(5);
});
