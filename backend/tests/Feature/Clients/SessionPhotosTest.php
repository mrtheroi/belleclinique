<?php

declare(strict_types=1);

use App\Models\Appointment;
use App\Models\Client;
use App\Models\Consent;
use App\Models\SessionPhoto;
use App\Modules\Appointments\Enums\AppointmentStatus;
use App\Modules\Clients\Enums\ConsentKind;
use App\Modules\Clients\Services\SessionPhotoService;
use App\Modules\Permissions\Services\RolePermissionService;
use App\Modules\Users\Enums\Role;
use Illuminate\Database\Events\TransactionCommitted;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;

beforeEach(function (): void {
    Storage::fake('s3');
    $this->admin = userWithRole(Role::Administrator, ['name' => 'Adriana Belmonte']);
    $this->client = Client::factory()->create();
    signedPhotosConsent($this->client, $this->admin->id);
    $this->session = photoSession($this->client);
});

function signedPhotosConsent(Client $client, int $userId, ConsentKind $kind = ConsentKind::Photos): void
{
    (new Consent)->forceFill([
        'client_id' => $client->id, 'kind' => $kind, 'title' => 'x', 'text' => 'x', 'signature' => 'x', 'captured_by_id' => $userId, 'signed_at' => now(),
    ])->save();
}

function photoSession(Client $client, AppointmentStatus $status = AppointmentStatus::Finished): Appointment
{
    return Appointment::factory()->for($client)->create(['status' => $status]);
}

/** A photo as the screen sends it, with a comment in place of the phone's metadata. */
function photoData(int $width = 30, int $height = 40, string $format = 'jpeg'): string
{
    $image = imagecreatetruecolor($width, $height);
    ob_start();
    $format === 'png' ? imagepng($image) : imagejpeg($image);
    $bytes = (string) ob_get_clean();
    if ($format === 'jpeg') {
        $bytes = substr($bytes, 0, 2)."\xFF\xFE\x00\x0DGPS 19.43,-".substr($bytes, 2);
    }

    return "data:image/{$format};base64,".base64_encode($bytes);
}

/** A blue photo of 40 × 80 with its top left corner in red, and the mark a phone leaves when it is held turned. */
function turnedPhoto(int $orientation): string
{
    $image = imagecreatetruecolor(40, 80);
    imagefill($image, 0, 0, imagecolorallocate($image, 0, 0, 255));
    imagefilledrectangle($image, 0, 0, 19, 15, imagecolorallocate($image, 255, 0, 0));
    ob_start();
    imagejpeg($image, null, 100);
    $bytes = (string) ob_get_clean();
    $exif = "Exif\0\0MM\0*".pack('N', 8).pack('n', 1).pack('nnNnn', 0x0112, 3, 1, $orientation, 0).pack('N', 0);

    return 'data:image/jpeg;base64,'.base64_encode(substr($bytes, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($bytes, 2));
}

function savePhoto(Appointment $session, string $slot = 'before/front', ?string $image = null, ?string $replaces = null): TestResponse
{
    return test()->putJson(
        "/api/clients/{$session->client_id}/sessions/{$session->id}/photos/{$slot}",
        document('session-photos', ['image' => $image ?? photoData(), 'replaces' => $replaces]),
    );
}

function grantPhotos(Role $role, string ...$permissions): void
{
    foreach ($permissions as $permission) {
        app(RolePermissionService::class)->grant(Spatie\Permission\Models\Role::findByName($role->value, 'web'), $permission);
    }
}

it('keeps a photo of a session in the private storage and lists it with a link that expires', function (): void {
    $this->freezeTime();
    $this->actingAs($this->admin);
    savePhoto($this->session, 'after/left')
        ->assertCreated()
        ->assertJsonPath('data.type', 'session-photos')
        ->assertJsonPath('data.attributes.session_id', (string) $this->session->id)
        ->assertJsonPath('data.attributes.moment', 'after')
        ->assertJsonPath('data.attributes.angle', 'left')
        ->assertJsonPath('data.attributes.uploaded_by_name', 'Adriana Belmonte');

    $files = Storage::disk('s3')->allFiles();
    expect($files)->toHaveCount(1)
        ->and($files[0])->not->toContain($this->client->name);

    $url = $this->getJson("/api/clients/{$this->client->id}/photos")->assertOk()->assertJsonCount(1, 'data')->json('data.0.attributes.url');
    expect($url)->toContain($files[0])->toContain('expiration='.now()->addMinutes(15)->timestamp);
});

it('writes the photo again without the metadata of the phone', function (): void {
    expect(base64_decode(substr(photoData(), 23)))->toContain('GPS');
    $this->actingAs($this->admin);
    savePhoto($this->session)->assertCreated();

    $stored = Storage::disk('s3')->get(Storage::disk('s3')->allFiles()[0]);
    expect($stored)->not->toContain('GPS')
        ->and(getimagesizefromstring($stored))->toMatchArray([0 => 30, 1 => 40, 'mime' => 'image/jpeg']);
});

it('turns the photo upright as the phone asks, before dropping that mark', function (int $orientation, array $size, array $corner): void {
    $this->actingAs($this->admin);
    savePhoto($this->session, image: turnedPhoto($orientation))->assertCreated();

    $stored = imagecreatefromstring(Storage::disk('s3')->get(Storage::disk('s3')->allFiles()[0]));
    expect([imagesx($stored), imagesy($stored)])->toBe($size);
    // Where the red corner ends up, as a share of the width and the height.
    [$x, $y] = [(int) ($corner[0] * $size[0]), (int) ($corner[1] * $size[1])];
    $color = imagecolorsforindex($stored, imagecolorat($stored, $x, $y));
    expect($color['red'])->toBeGreaterThan(200)->and($color['blue'])->toBeLessThan(80);
})->with([
    'upright' => [1, [40, 80], [.25, .1]],
    'mirrored' => [2, [40, 80], [.75, .1]],
    'upside down' => [3, [40, 80], [.75, .9]],
    'mirrored upside down' => [4, [40, 80], [.25, .9]],
    'mirrored on its side' => [5, [80, 40], [.1, .25]],
    'on its right side' => [6, [80, 40], [.9, .25]],
    'mirrored on its other side' => [7, [80, 40], [.9, .75]],
    'on its left side' => [8, [80, 40], [.1, .75]],
]);

it('only takes a photo it can open, of a size it can handle', function (?string $image, string $error): void {
    $this->actingAs($this->admin);

    savePhoto($this->session, image: $image)->assertJsonApiValidationErrors(['image' => $error]);
    expect(Storage::disk('s3')->allFiles())->toBeEmpty();
})->with([
    'nothing' => ['', 'Elige una foto.'],
    'not an image' => ['data:image/jpeg;base64,'.base64_encode('hola'), 'No pudimos abrir la foto. Elige otra.'],
    'only its first bytes' => [fn (): string => substr(photoData(), 0, 123), 'No pudimos abrir la foto. Elige otra.'],
    'another format' => [fn (): string => photoData(format: 'png'), 'No pudimos abrir la foto. Elige otra.'],
    'too many pixels' => [fn (): string => photoData(2001, 1), 'La foto es demasiado grande.'],
]);

it('takes no photo until the patient signs the photographs consent', function (): void {
    $other = Client::factory()->create();
    signedPhotosConsent($other, $this->admin->id, ConsentKind::Procedure);
    $this->actingAs($this->admin);

    savePhoto(photoSession($other))->assertJsonApiValidationErrors(['consent' => 'Falta que el paciente firme el consentimiento de fotografías.']);
    expect(Storage::disk('s3')->allFiles())->toBeEmpty();
});

it('replaces a photo, deleting the old file, only for whoever may update records', function (): void {
    $this->actingAs($this->admin);
    $first = savePhoto($this->session)->json('data.id');
    $file = Storage::disk('s3')->allFiles();

    grantPhotos(Role::Assistant, 'clients.view', 'records.create');
    $this->actingAs(userWithRole(Role::Assistant));
    savePhoto($this->session, replaces: $first)->assertForbidden();
    expect(Storage::disk('s3')->allFiles())->toBe($file);

    $this->actingAs($this->admin);
    $second = savePhoto($this->session, replaces: $first)->assertCreated()->json('data.id');
    expect($second)->not->toBe($first)
        ->and(Storage::disk('s3')->allFiles())->toHaveCount(1)->not->toBe($file);
    $this->getJson("/api/clients/{$this->client->id}/photos")->assertJsonPath('data.*.id', [$second]);
});

it('does not write over a photo someone else added or replaced meanwhile', function (?string $seen): void {
    $this->actingAs($this->admin);
    savePhoto($this->session)->assertCreated();
    $file = Storage::disk('s3')->allFiles();

    savePhoto($this->session, replaces: $seen)
        ->assertJsonApiValidationErrors(['replaces' => 'Alguien más cambió esta foto mientras tanto. Revísala antes de reemplazarla.']);
    expect(Storage::disk('s3')->allFiles())->toBe($file);
})->with(['added' => [null], 'replaced' => ['999']]);

it('keeps the old photo when the new one cannot be stored', function (bool $throws): void {
    $this->actingAs($this->admin);
    $first = savePhoto($this->session)->json('data.id');
    $disk = Mockery::mock(Storage::disk('s3'))->makePartial();
    $put = $disk->shouldReceive('put');
    $throws ? $put->andThrow(new RuntimeException('S3 is down')) : $put->andReturnFalse();
    Storage::set('s3', $disk);

    savePhoto($this->session, replaces: $first)->assertServerError();
    expect(DB::table('session_photos')->pluck('id')->all())->toBe([(int) $first])
        ->and($disk->allFiles())->toHaveCount(1);
})->with([
    'and says so' => true,
    // Laravel Cloud sets the disk up on its own, and there it only answers false.
    'and only answers false' => false,
]);

it('leaves no file behind when the storage takes it and its answer is lost', function (): void {
    $this->actingAs($this->admin);
    $real = Storage::disk('s3');
    $disk = Mockery::mock($real)->makePartial();
    $disk->shouldReceive('put')->andReturnUsing(function (string $path, string $contents) use ($real): never {
        $real->put($path, $contents);
        throw new RuntimeException('Timed out');
    });
    Storage::set('s3', $disk);

    savePhoto($this->session)->assertServerError();
    expect($real->allFiles())->toBeEmpty();
});

it('keeps the file of a photo that was recorded, though the answer of the database was lost', function (): void {
    $this->actingAs($this->admin);
    Event::listen(TransactionCommitted::class, fn () => throw new RuntimeException('Connection lost'));

    savePhoto($this->session)->assertServerError();
    expect(Storage::disk('s3')->allFiles())->toBe(DB::table('session_photos')->pluck('path')->all())->toHaveCount(1);
});

it('deletes the replaced file though the answer of the database was lost', function (): void {
    $this->actingAs($this->admin);
    $first = savePhoto($this->session)->json('data.id');
    $old = Storage::disk('s3')->allFiles()[0];
    Event::listen(TransactionCommitted::class, fn () => throw new RuntimeException('Connection lost'));

    savePhoto($this->session, replaces: $first)->assertServerError();
    expect(Storage::disk('s3')->allFiles())->toBe(DB::table('session_photos')->pluck('path')->all())
        ->toHaveCount(1)->not->toContain($old);
});

it('reports an old file that could not be deleted, as nothing else would tell it is still there', function (): void {
    Exceptions::fake();
    $this->actingAs($this->admin);
    $first = savePhoto($this->session)->json('data.id');
    $old = Storage::disk('s3')->allFiles()[0];
    $disk = Mockery::mock(Storage::disk('s3'))->makePartial();
    $disk->shouldReceive('delete')->andReturnFalse();
    Storage::set('s3', $disk);

    savePhoto($this->session, replaces: $first)->assertCreated();
    Exceptions::assertReported(fn (RuntimeException $exception): bool => str_contains($exception->getMessage(), $old));
});

it('shows them with records.view and adds them with records.create', function (): void {
    grantPhotos(Role::Assistant, 'clients.view');
    $assistant = userWithRole(Role::Assistant);
    $this->actingAs($assistant)->getJson("/api/clients/{$this->client->id}/photos")->assertForbidden();

    grantPhotos(Role::Assistant, 'records.view');
    $this->actingAs($assistant->fresh())->getJson("/api/clients/{$this->client->id}/photos")->assertOk();
    savePhoto($this->session)->assertForbidden();
});

it('answers 404 outside the file of the patient, or for a place no photo has', function (): void {
    $this->actingAs($this->admin);
    savePhoto($this->session, 'during/front')->assertNotFound();
    savePhoto($this->session, 'before/top')->assertNotFound();
    savePhoto(photoSession($this->client, AppointmentStatus::Pending))->assertNotFound();
    $this->putJson('/api/clients/'.Client::factory()->create()->id."/sessions/{$this->session->id}/photos/before/front", document('session-photos', ['image' => photoData()]))->assertNotFound();

    grantPhotos(Role::Specialist, 'clients.view', 'records.view', 'records.create');
    $this->actingAs(userWithRole(Role::Specialist));
    $this->getJson("/api/clients/{$this->client->id}/photos")->assertNotFound();
    savePhoto($this->session)->assertNotFound();
});

it('lists only the photos of the patient, without a query for each one', function (): void {
    $other = Client::factory()->create();
    signedPhotosConsent($other, $this->admin->id);
    $this->actingAs($this->admin);
    savePhoto(photoSession($other))->assertCreated();
    savePhoto($this->session)->assertCreated();
    $count = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson("/api/clients/{$this->client->id}/photos")->assertOk();

        return count(DB::getQueryLog());
    };
    $this->getJson("/api/clients/{$this->client->id}/photos")->assertJsonCount(1, 'data');
    $one = $count();
    savePhoto($this->session, 'before/left')->assertCreated();
    savePhoto($this->session, 'before/right')->assertCreated();

    expect($count())->toBe($one);
});

it('signs the links for the storage itself, never the open address of the bucket', function (): void {
    Storage::set('s3', Storage::build([
        ...config()->array('filesystems.disks.s3'),
        'key' => 'key', 'secret' => 'secret', 'region' => 'auto', 'bucket' => 'photos',
        'endpoint' => 'https://account.r2.example.test', 'url' => 'https://open.example.test',
    ]));
    $photo = (new SessionPhoto)->forceFill(['path' => 'session-photos/1/a.jpg']);

    expect(SessionPhotoService::link($photo))
        ->toStartWith('https://photos.account.r2.example.test/session-photos/1/a.jpg?')
        ->toContain('X-Amz-Signature=')
        ->toContain('X-Amz-Expires=900');
});
