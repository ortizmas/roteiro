<?php

declare(strict_types=1);

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\OrganizationInvitationController;
use App\Http\Controllers\OrganizationMemberController;
use App\Http\Controllers\PersonController;
use App\Http\Controllers\ProgramController;
use App\Http\Controllers\ProgramNotificationController;
use App\Http\Controllers\ProgramRecurrenceController;
use App\Http\Controllers\ProgramStructureController;
use App\Http\Controllers\ProgramTemplateController;
use App\Http\Controllers\PublicProgramController;
use App\Http\Controllers\SongController;
use App\Http\Middleware\EnsureOrganizationAccess;
use App\Models\Organization;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/v1/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::prefix('v1/auth')->group(function (): void {
    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });

    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:5,1,auth-register');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:5,1,auth-login');
});

Route::prefix('v1/organizations')
    ->middleware('auth:sanctum')
    ->group(function (): void {
        Route::get('/', [OrganizationController::class, 'index']);
        Route::post('/', [OrganizationController::class, 'store']);
    });

Route::prefix('v1/organizations/{organization}')
    ->middleware(['auth:sanctum', EnsureOrganizationAccess::class])
    ->group(function (): void {
        Route::get('/', [OrganizationController::class, 'show']);
        Route::put('/', [OrganizationController::class, 'update']);
        Route::get('programs', [ProgramController::class, 'index']);
        Route::post('programs', [ProgramController::class, 'store']);
        Route::get('programs/{program}', [ProgramController::class, 'show'])->whereNumber('program');
        Route::put('programs/{program}', [ProgramController::class, 'update'])->whereNumber('program');
        Route::delete('programs/{program}', [ProgramController::class, 'destroy'])->whereNumber('program');
        Route::get('programs/{program}/export/whatsapp', [ProgramController::class, 'exportWhatsapp'])->whereNumber('program');
        Route::get('programs/{program}/export/pdf', [ProgramController::class, 'exportPdf'])->whereNumber('program');
        Route::get('programs/{program}/presentation', [ProgramController::class, 'presentation'])->whereNumber('program');
        Route::post('programs/{program}/public-link', [ProgramController::class, 'regeneratePublicLink'])->whereNumber('program');
        Route::delete('programs/{program}/public-link', [ProgramController::class, 'revokePublicLink'])->whereNumber('program');
        Route::post('programs/{program}/recalculate-times', [ProgramController::class, 'recalculateTimes'])->whereNumber('program');
        Route::post('programs/{program}/duplicate', [ProgramController::class, 'duplicate'])->whereNumber('program');
        Route::get('programs/{program}/recurrence', [ProgramRecurrenceController::class, 'show'])->whereNumber('program');
        Route::put('programs/{program}/recurrence', [ProgramRecurrenceController::class, 'update'])->whereNumber('program');
        Route::delete('programs/{program}/recurrence', [ProgramRecurrenceController::class, 'destroy'])->whereNumber('program');
        Route::post('programs/{program}/recurrence/generate', [ProgramRecurrenceController::class, 'generate'])->whereNumber('program');
        Route::get('programs/{program}/notifications', [ProgramNotificationController::class, 'index'])->whereNumber('program');
        Route::post('programs/{program}/notifications', [ProgramNotificationController::class, 'store'])->whereNumber('program')->middleware('throttle:10,1');
        Route::get('templates', [ProgramTemplateController::class, 'index']);
        Route::post('templates', [ProgramTemplateController::class, 'store']);
        Route::get('templates/suggested', [ProgramTemplateController::class, 'suggested']);
        Route::post('templates/suggested/{key}/apply', [ProgramTemplateController::class, 'applySuggested'])->where('key', '[a-z0-9-]+');
        Route::get('templates/{template}', [ProgramTemplateController::class, 'show'])->whereNumber('template');
        Route::delete('templates/{template}', [ProgramTemplateController::class, 'destroy'])->whereNumber('template');
        Route::post('templates/{template}/apply', [ProgramTemplateController::class, 'apply'])->whereNumber('template');
        Route::put('programs/{program}/sections/reorder', [ProgramStructureController::class, 'reorderSections'])->whereNumber('program');
        Route::put('sections/{section}/items/reorder', [ProgramStructureController::class, 'reorderItems'])->whereNumber('section');
        Route::post('programs/{program}/sections', [ProgramStructureController::class, 'storeSection'])->whereNumber('program');
        Route::patch('sections/{section}', [ProgramStructureController::class, 'updateSection'])->whereNumber('section');
        Route::delete('sections/{section}', [ProgramStructureController::class, 'destroySection'])->whereNumber('section');
        Route::post('sections/{section}/items/batch', [ProgramStructureController::class, 'storeItems'])->whereNumber('section');
        Route::post('sections/{section}/items', [ProgramStructureController::class, 'storeItem'])->whereNumber('section');
        Route::patch('items/{item}', [ProgramStructureController::class, 'updateItem'])->whereNumber('item');
        Route::delete('items/{item}', [ProgramStructureController::class, 'destroyItem'])->whereNumber('item');
        Route::get('people', [PersonController::class, 'index']);
        Route::post('people', [PersonController::class, 'store']);
        Route::put('people/{person}', [PersonController::class, 'update'])->whereNumber('person');
        Route::delete('people/{person}', [PersonController::class, 'destroy'])->whereNumber('person');
        Route::get('songs', [SongController::class, 'index']);
        Route::post('songs', [SongController::class, 'store']);
        Route::put('songs/{song}', [SongController::class, 'update'])->whereNumber('song');
        Route::delete('songs/{song}', [SongController::class, 'destroy'])->whereNumber('song');
        Route::get('members', [OrganizationMemberController::class, 'index']);
        Route::get('members/candidates', [OrganizationMemberController::class, 'candidates']);
        Route::post('members', [OrganizationMemberController::class, 'store']);
        Route::patch('members/{user}', [OrganizationMemberController::class, 'update'])->whereNumber('user');
        Route::delete('members/{user}', [OrganizationMemberController::class, 'destroy'])->whereNumber('user');
        Route::get('invitations', [OrganizationInvitationController::class, 'index']);
        Route::post('invitations', [OrganizationInvitationController::class, 'store'])->middleware('throttle:20,1');
        Route::delete('invitations/{invitation}', [OrganizationInvitationController::class, 'destroy'])->whereNumber('invitation');
    });

// Public read-only link: no login. The throttle makes guessing tokens even less practical.
Route::get('v1/public/programs/{token}', [PublicProgramController::class, 'show'])
    ->where('token', '[A-Za-z0-9]+')
    ->middleware('throttle:60,1');

// Invitation link from the e-mail: anyone with the token sees the summary; accepting requires login.
Route::prefix('v1/invitations/{token}')->where(['token' => '[A-Za-z0-9]+'])->group(function (): void {
    Route::get('/', [InvitationController::class, 'show'])->middleware('throttle:30,1');
    Route::post('accept', [InvitationController::class, 'accept'])->middleware(['auth:sanctum', 'throttle:10,1']);
});

Route::prefix('v1/admin')
    ->middleware(['auth:sanctum', 'can:create,'.Organization::class])
    ->group(function (): void {
        Route::get('organizations', [AdminController::class, 'organizations']);
        Route::post('organizations', [OrganizationController::class, 'store']);
        Route::patch('organizations/{organization}/suspend', [AdminController::class, 'suspend'])
            ->middleware(EnsureOrganizationAccess::class);
        Route::get('users', [AdminController::class, 'users']);
        Route::post('users', [AuthController::class, 'register']);
        Route::patch('users/{user}', [AdminController::class, 'updateUser'])->whereNumber('user');
    });
