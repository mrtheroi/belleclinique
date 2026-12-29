<?php

declare(strict_types=1);

use App\Modules\Appointments\Http\Controllers\AppointmentController;
use App\Modules\Auth\Http\Controllers\AuthController;
use App\Modules\Clients\Http\Controllers\ClientController;
use App\Modules\Clients\Http\Controllers\ClientNoteController;
use App\Modules\Clients\Http\Controllers\ClinicalHistoryController;
use App\Modules\Clients\Http\Controllers\ConsentController;
use App\Modules\Clients\Http\Controllers\SessionPhotoController;
use App\Modules\Clients\Http\Controllers\TreatmentSessionController;
use App\Modules\Inventory\Http\Controllers\InventoryController;
use App\Modules\Permissions\Http\Controllers\PermissionController;
use App\Modules\Permissions\Http\Controllers\RoleController;
use App\Modules\Sales\Http\Controllers\CashRegisterController;
use App\Modules\Sales\Http\Controllers\SaleController;
use App\Modules\Services\Http\Controllers\ServiceController;
use App\Modules\Specialists\Http\Controllers\ClientSpecialistController;
use App\Modules\Specialists\Http\Controllers\SpecialistController;
use App\Modules\Users\Enums\Role;
use App\Modules\Users\Http\Controllers\InvitationController;
use App\Modules\Users\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/invitations/accept', [InvitationController::class, 'accept']);

Route::middleware(['auth:sanctum', 'active'])->group(function (): void {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/clients', [ClientController::class, 'index'])->middleware('can:clients.view');
    Route::get('/clients/{client}', [ClientController::class, 'show'])->middleware('can:clients.view')->name('clients.show');
    Route::post('/clients', [ClientController::class, 'store'])->middleware('can:clients.create');
    Route::patch('/clients/{client}', [ClientController::class, 'update'])->middleware('can:clients.update');
    Route::get('/specialists', [SpecialistController::class, 'index'])->middleware('can:specialists.list');
    Route::get('/appointments', [AppointmentController::class, 'index'])->middleware('can:appointments.view');
    Route::post('/appointments', [AppointmentController::class, 'store'])->middleware('can:appointments.create');
    Route::patch('/appointments/{appointment}', [AppointmentController::class, 'update'])->middleware('can:appointments.update');
    Route::post('/appointments/{appointment}/reschedule', [AppointmentController::class, 'reschedule'])->middleware('can:appointments.update');
    Route::get('/services', [ServiceController::class, 'index'])->middleware('can:services.view');
    Route::post('/services', [ServiceController::class, 'store'])->middleware('can:services.create');
    Route::patch('/services/{service}', [ServiceController::class, 'update'])->middleware('can:services.update');
    Route::get('/clients/{client}/specialist-changes', [ClientSpecialistController::class, 'index'])->middleware('can:clients.view');
    Route::post('/clients/{client}/specialist-changes', [ClientSpecialistController::class, 'store'])->middleware('can:clients.update');
    Route::get('/clients/{client}/notes', [ClientNoteController::class, 'index'])->middleware('can:records.view');
    Route::post('/clients/{client}/notes', [ClientNoteController::class, 'store'])->middleware('can:records.create');
    Route::get('/clients/{client}/sessions', [TreatmentSessionController::class, 'index'])->middleware('can:records.view');
    Route::put('/clients/{client}/sessions/{session}', [TreatmentSessionController::class, 'update'])->middleware('can:records.create')->whereNumber('session');
    Route::get('/clients/{client}/photos', [SessionPhotoController::class, 'index'])->middleware('can:records.view');
    Route::put('/clients/{client}/sessions/{session}/photos/{moment}/{angle}', [SessionPhotoController::class, 'update'])->middleware('can:records.create')->whereNumber('session');
    Route::get('/clients/{client}/consents', [ConsentController::class, 'index'])->middleware('can:records.view');
    Route::get('/clients/{client}/consents/{consent}', [ConsentController::class, 'show'])->middleware('can:records.view')->whereNumber('consent');
    Route::post('/clients/{client}/consents', [ConsentController::class, 'store'])->middleware('can:records.create');
    Route::post('/clients/{client}/consents/preview', [ConsentController::class, 'preview'])->middleware('can:records.create');
    Route::get('/clients/{client}/clinical-history', [ClinicalHistoryController::class, 'show'])->middleware('can:records.view');
    Route::put('/clients/{client}/clinical-history', [ClinicalHistoryController::class, 'update'])->middleware('can:records.create');

    Route::get('/inventory-items', [InventoryController::class, 'index'])->middleware('can:inventory.view');
    Route::post('/inventory-items', [InventoryController::class, 'store'])->middleware('can:inventory.create');
    Route::patch('/inventory-items/{item}', [InventoryController::class, 'update'])->middleware('can:inventory.update')->whereNumber('item');
    Route::post('/inventory-items/{item}/movements', [InventoryController::class, 'move'])->middleware('can:inventory.update')->whereNumber('item');

    Route::get('/cash-registers/current', [CashRegisterController::class, 'current'])->middleware('can:sales.view');
    Route::post('/cash-registers', [CashRegisterController::class, 'store'])->middleware('can:sales.create');
    Route::post('/cash-registers/{register}/closing', [CashRegisterController::class, 'close'])->middleware('can:sales.create')->whereNumber('register');
    Route::get('/sales', [SaleController::class, 'index'])->middleware('can:sales.view');
    Route::post('/sales', [SaleController::class, 'store'])->middleware('can:sales.create');
    Route::post('/sales/{sale}/cancellation', [SaleController::class, 'cancel'])->middleware('can:sales.delete')->whereNumber('sale');
    Route::get('/sale-options', [SaleController::class, 'options'])->middleware('can:sales.create');

    Route::middleware('role:'.Role::Administrator->value)->group(function (): void {
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/{user}', [UserController::class, 'show'])->name('users.show');
        Route::post('/users', [UserController::class, 'store']);
        Route::patch('/users/{user}', [UserController::class, 'update']);
        Route::post('/users/{user}/invitation', [UserController::class, 'resendInvitation']);

        Route::get('/permissions', [PermissionController::class, 'index']);
        Route::get('/roles', [RoleController::class, 'index']);
        Route::get('/roles/{role}', [RoleController::class, 'show'])->name('roles.show');
        Route::put('/roles/{role}/permissions/{permission}', [RoleController::class, 'grant']);
        Route::delete('/roles/{role}/permissions/{permission}', [RoleController::class, 'revoke']);
    });
});
