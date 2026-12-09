<?php

use App\Http\Controllers\Account\UpdateMyAreaController;
use App\Http\Controllers\Admin\AttendDamagedFreightController;
use App\Http\Controllers\Admin\ClearDamagedFreightController;
use App\Http\Controllers\Admin\DestroyCustomerFlagController;
use App\Http\Controllers\Admin\DestroyManifestSealsController;
use App\Http\Controllers\Admin\DestroyPhotoInboxItemController;
use App\Http\Controllers\Admin\ImportManifestDgQuantitiesController;
use App\Http\Controllers\Admin\ListPhotoFoldersController;
use App\Http\Controllers\Admin\ListPhotoInboxController;
use App\Http\Controllers\Admin\MoveYardLocationController;
use App\Http\Controllers\Admin\OperationsOverviewDataController;
use App\Http\Controllers\Admin\ReopenManifestController;
use App\Http\Controllers\Admin\ResolveTrailerFaultController;
use App\Http\Controllers\Admin\SearchConnotesController;
use App\Http\Controllers\Admin\SendManifestBroadcastController;
use App\Http\Controllers\Admin\SendManifestPaperworkController;
use App\Http\Controllers\Admin\ShowAdminManifestController;
use App\Http\Controllers\Admin\ShowAdminTrailerPhotoController;
use App\Http\Controllers\Admin\ShowAdminYardMapController;
use App\Http\Controllers\Admin\ShowConnoteReconciliationController;
use App\Http\Controllers\Admin\ShowCustomerFlagsController;
use App\Http\Controllers\Admin\ShowHandlingUnitPhotoController;
use App\Http\Controllers\Admin\ShowManifestPaperworkController;
use App\Http\Controllers\Admin\ShowOperationsOverviewController;
use App\Http\Controllers\Admin\ShowPhotoImportController;
use App\Http\Controllers\Admin\ShowPhotoInboxFileController;
use App\Http\Controllers\Admin\ShowSealsController;
use App\Http\Controllers\Admin\ShowTrailerFaultPhotoController;
use App\Http\Controllers\Admin\StoreBulkTrailerPhotoController;
use App\Http\Controllers\Admin\StoreCustomerFlagController;
use App\Http\Controllers\Admin\StoreSealBatchesController;
use App\Http\Controllers\Admin\StoreYardLocationController;
use App\Http\Controllers\Admin\UpdateHandlingUnitDgQuantityController;
use App\Http\Controllers\Admin\UpdateManifestDriverController;
use App\Http\Controllers\Admin\UpdateManifestTrailerNumberController;
use App\Http\Controllers\Admin\UpdateMovementSheetController;
use App\Http\Controllers\Admin\UpdateSealController;
use App\Http\Controllers\Admin\UpdateYardLocationController;
use App\Http\Controllers\Auth\PinLoginController;
use App\Http\Controllers\Depot\ShowDepotStockController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Loading\AdjustManifestEquipmentController;
use App\Http\Controllers\Loading\CloseManifestController;
use App\Http\Controllers\Loading\DestroyTrailerPhotoController;
use App\Http\Controllers\Loading\FinishManifestLoadingController;
use App\Http\Controllers\Loading\FlagHandlingUnitIbcController;
use App\Http\Controllers\Loading\ListAvailableManifestsController;
use App\Http\Controllers\Loading\ListManifestConsignmentsController;
use App\Http\Controllers\Loading\ListManifestMustTravelsController;
use App\Http\Controllers\Loading\ListNextUpController;
use App\Http\Controllers\Loading\ListTrailerPhotosController;
use App\Http\Controllers\Loading\LoadHandlingUnitController;
use App\Http\Controllers\Loading\LoadingController;
use App\Http\Controllers\Loading\ManifestPresenceController;
use App\Http\Controllers\Loading\ManifestSummaryController;
use App\Http\Controllers\Loading\PrintHandlingUnitLabelController;
use App\Http\Controllers\Loading\RelocateMismatchedHandlingUnitController;
use App\Http\Controllers\Loading\ReportHandlingUnitExceptionController;
use App\Http\Controllers\Loading\ReportUnscannableFreightController;
use App\Http\Controllers\Loading\ResumeLoadingController;
use App\Http\Controllers\Loading\ScanOffHandlingUnitController;
use App\Http\Controllers\Loading\SearchLabelConnoteController;
use App\Http\Controllers\Loading\SendLoaderMessageController;
use App\Http\Controllers\Loading\ShowDepotManifestsController;
use App\Http\Controllers\Loading\ShowDgMapController;
use App\Http\Controllers\Loading\ShowLabelsController;
use App\Http\Controllers\Loading\ShowLoadingChecklistController;
use App\Http\Controllers\Loading\ShowManifestConsignmentController;
use App\Http\Controllers\Loading\ShowManifestController;
use App\Http\Controllers\Loading\ShowMovementSummaryController;
use App\Http\Controllers\Loading\ShowTrailerPhotoController;
use App\Http\Controllers\Loading\SimulateHandlingUnitScanController;
use App\Http\Controllers\Loading\SimulateScanOffController;
use App\Http\Controllers\Loading\StoreLoadingChecklistController;
use App\Http\Controllers\Loading\StoreTrailerFaultController;
use App\Http\Controllers\Loading\StoreTrailerPhotoController;
use App\Http\Controllers\Loading\UnflagHandlingUnitIbcController;
use App\Http\Controllers\Loading\UpdateConsignmentHoldBackController;
use App\Http\Controllers\Loading\UpdateManifestItemPositionController;
use App\Http\Controllers\Loading\UpdateManifestTrailerController;
use App\Http\Controllers\Loading\UpdateManifestUnitLabelsController;
use App\Http\Controllers\Loading\VerifyManifestDgController;
use App\Http\Controllers\MustTravel\DeleteMustTravelController;
use App\Http\Controllers\MustTravel\ListMustTravelsController;
use App\Http\Controllers\MustTravel\ListMustTravelSuggestionsController;
use App\Http\Controllers\MustTravel\ShowMustTravelHistoryController;
use App\Http\Controllers\MustTravel\ShowMustTravelPageController;
use App\Http\Controllers\MustTravel\StoreMustTravelsController;
use App\Http\Controllers\MustTravel\StoreMustTravelUpdateController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\Photos\ShowPhotoLinkController;
use App\Http\Controllers\Photos\ShowPhotoRequestController;
use App\Http\Controllers\Photos\StorePhotoLinkUploadController;
use App\Http\Controllers\Photos\StorePhotoRequestController;
use App\Http\Controllers\Unload\ConfirmHandlingUnitDropController;
use App\Http\Controllers\Unload\DirectHandlingUnitController;
use App\Http\Controllers\Unload\ShowBayBoardController;
use App\Http\Controllers\Unload\ShowYardMapController;
use App\Http\Controllers\Unload\SimulateUnloadScanController;
use App\Http\Controllers\Unload\UnloadController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Laravel\Fortify\Features;

Route::get('/', HomeController::class)->name('home');

// A public, send-it-as-a-link overview of the app. No sign-in, no data.
Route::get('overview', fn () => Inertia::render('overview')->withViewData(['meta' => [
    'title' => 'freightOps: paperless freight operations',
    'description' => 'A tablet app for the warehouse and the office that takes a trailer from first scan to finished paperwork: faster, more accurate and with far less paper.',
    'image' => url('/landing/preview.jpg'),
]]))->name('overview');

// The same idea for developers and IT: how it is built, and what is missing.
Route::get('tech', fn () => Inertia::render('tech')->withViewData(['meta' => [
    'title' => 'freightOps: how it is built',
    'description' => 'Notes for developers and IT: the stack, the design choices, how it is tested, what is still missing, and where a team could help.',
    'image' => url('/landing/preview.jpg'),
]]))->name('tech');

// A phone opens this from a QR code to add photos to one trailer or pallet.
// Looking is open (it only says whether the link is good); uploading needs sign-in.
Route::get('p/{token}', ShowPhotoLinkController::class)->middleware('throttle:60,1')->name('photo-link.show');
Route::post('p/{token}/photo', StorePhotoLinkUploadController::class)->middleware(['auth', 'throttle:30,1'])->name('photo-link.upload');

// Touched before a silent re-login so a fresh session and CSRF cookie exist.
Route::get('session/ping', fn () => response()->noContent())->name('session.ping');

Route::middleware('guest')->group(function () {
    Route::post('login/pin', PinLoginController::class)->name('login.pin');

    Route::get('login/password', fn (Request $request) => Inertia::render('auth/password-login', [
        'canResetPassword' => Features::enabled(Features::resetPasswords()),
        'status' => $request->session()->get('status'),
    ]))->name('login.password');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', fn () => Inertia::render('dashboard'))
        ->name('dashboard');

    Route::get('loading/in-depot', ShowDepotStockController::class)
        ->name('loading.in-depot');

    Route::get('help', fn () => Inertia::render('help'))
        ->name('help');

    Route::post('photo-requests', StorePhotoRequestController::class)->name('photo-requests.store');
    Route::get('photo-requests/{photoRequest}', ShowPhotoRequestController::class)->name('photo-requests.show');

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notifications/read', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'read'])->name('notifications.read');

    Route::put('me/area', UpdateMyAreaController::class)->name('me.area');

    Route::get('admin/must-travels', ShowMustTravelPageController::class)->name('must-travels.page');
    Route::get('admin/must-travels/data', ListMustTravelsController::class)->name('must-travels.index');
    Route::get('admin/must-travels/suggestions', ListMustTravelSuggestionsController::class)->name('must-travels.suggestions');
    Route::get('admin/must-travels/{mustTravel}/history', ShowMustTravelHistoryController::class)->name('must-travels.history');
    Route::post('admin/must-travels/{mustTravel}/updates', StoreMustTravelUpdateController::class)->name('must-travels.updates.store');
    Route::delete('admin/must-travels/{mustTravel}', DeleteMustTravelController::class)->name('must-travels.destroy');
    Route::get('loading/manifests/{manifest}/must-travels', ListManifestMustTravelsController::class)->name('loading.manifest.must-travels');
    Route::post('admin/must-travels', StoreMustTravelsController::class)->name('must-travels.store');

    Route::get('loading/resume', ResumeLoadingController::class)
        ->name('loading.resume');

    Route::get('loading', LoadingController::class)
        ->name('loading.index');

    Route::get('loading/depots/{depot}', ShowDepotManifestsController::class)
        ->name('loading.depot');

    Route::get('loading/manifests/{manifest}', ShowManifestController::class)
        ->name('loading.manifest');

    Route::post('loading/manifests/{manifest}/equipment/adjust', AdjustManifestEquipmentController::class)
        ->name('loading.manifest.equipment.adjust');

    Route::get('loading/manifests/{manifest}/finish', [FinishManifestLoadingController::class, 'show'])
        ->name('loading.manifest.finish.show');

    Route::post('loading/manifests/{manifest}/finish', [FinishManifestLoadingController::class, 'store'])
        ->name('loading.manifest.finish');

    Route::delete('loading/manifests/{manifest}/finish', [FinishManifestLoadingController::class, 'destroy'])
        ->name('loading.manifest.reopen');

    Route::post('loading/manifests/{manifest}/close', CloseManifestController::class)
        ->name('loading.manifest.close');

    Route::get('loading/manifests/{manifest}/summary', ManifestSummaryController::class)
        ->name('loading.manifest.summary');

    Route::patch('loading/manifests/{manifest}/trailer', UpdateManifestTrailerController::class)
        ->name('loading.manifest.trailer');

    Route::post('loading/manifests/{manifest}/pallets/{handlingUnit}/ibc', FlagHandlingUnitIbcController::class)
        ->name('loading.manifest.ibc');
    Route::delete('loading/manifests/{manifest}/pallets/{handlingUnit}/ibc', UnflagHandlingUnitIbcController::class)
        ->name('loading.manifest.ibc.clear');

    Route::patch('loading/manifests/{manifest}/pallets/{handlingUnit}/position', UpdateManifestItemPositionController::class)
        ->name('loading.manifest.position');

    Route::post('loading/manifests/{manifest}/pallets/{handlingUnit}/verify-dg', VerifyManifestDgController::class)
        ->name('loading.manifest.verify-dg');

    Route::get('loading/manifests/{manifest}/photos', ListTrailerPhotosController::class)
        ->name('loading.manifest.photos.index');

    Route::post('loading/manifests/{manifest}/photos', StoreTrailerPhotoController::class)
        ->name('loading.manifest.photos.store');

    Route::get('loading/manifests/{manifest}/photos/{trailerPhoto}', ShowTrailerPhotoController::class)
        ->name('loading.manifest.photos.show');

    Route::delete('loading/manifests/{manifest}/photos/{trailerPhoto}', DestroyTrailerPhotoController::class)
        ->name('loading.manifest.photos.destroy');

    Route::get('loading/manifests/{manifest}/checklist', ShowLoadingChecklistController::class)
        ->name('loading.manifest.checklist.show');

    Route::post('loading/manifests/{manifest}/checklist', StoreLoadingChecklistController::class)
        ->name('loading.manifest.checklist.store');

    Route::get('loading/manifests/{manifest}/dg-map', ShowDgMapController::class)
        ->name('loading.manifest.dg-map');

    Route::get('loading/manifests/{manifest}/movement-summary', ShowMovementSummaryController::class)
        ->name('loading.manifest.movement-summary');

    Route::get('loading/manifests/{manifest}/consignments', ListManifestConsignmentsController::class)
        ->name('loading.manifest.consignments');

    Route::get('loading/manifests/{manifest}/next-up', ListNextUpController::class)
        ->name('loading.manifest.next-up');

    Route::get('loading/manifests/{manifest}/consignments/{consignment}', ShowManifestConsignmentController::class)
        ->name('loading.manifest.consignment');

    Route::patch('loading/manifests/{manifest}/consignments/{consignment}/hold-back', UpdateConsignmentHoldBackController::class)
        ->name('loading.manifest.consignment.hold-back');

    Route::post('loading/manifests/{manifest}/scan', LoadHandlingUnitController::class)
        ->name('loading.scan');

    Route::post('loading/manifests/{manifest}/scan-off', ScanOffHandlingUnitController::class)
        ->name('loading.scan-off');

    Route::post('loading/manifests/{manifest}/relocate-mismatched', RelocateMismatchedHandlingUnitController::class)
        ->name('loading.relocate-mismatched');

    Route::post('loading/manifests/{manifest}/message', SendLoaderMessageController::class)
        ->name('loading.manifest.message');
    Route::post('loading/manifests/{manifest}/unscannable-freight', ReportUnscannableFreightController::class)
        ->name('loading.manifest.unscannable-freight');

    Route::post('loading/manifests/{manifest}/exceptions', ReportHandlingUnitExceptionController::class)
        ->name('loading.manifest.exceptions');

    Route::post('loading/manifests/{manifest}/faults', StoreTrailerFaultController::class)
        ->name('loading.manifest.faults.store');

    Route::get('loading/manifests/{manifest}/simulate-scan-off', SimulateScanOffController::class)
        ->name('loading.simulate-scan-off');

    Route::put('loading/manifests/{manifest}/units/{unit}/labels', UpdateManifestUnitLabelsController::class)
        ->whereNumber('unit')
        ->name('loading.manifest.unit-labels');

    Route::post('loading/manifests/{manifest}/presence', ManifestPresenceController::class)
        ->name('loading.manifest.presence');

    Route::get('loading/manifests/{manifest}/simulate-scan', SimulateHandlingUnitScanController::class)
        ->name('loading.simulate-scan');

    Route::get('loading/manifests', ListAvailableManifestsController::class)
        ->name('loading.manifests');

    Route::get('loading/labels', ShowLabelsController::class)
        ->name('loading.labels');

    Route::post('loading/labels/search', SearchLabelConnoteController::class)
        ->name('loading.labels.search');

    Route::post('loading/pallets/{handlingUnit}/label', PrintHandlingUnitLabelController::class)
        ->name('loading.pallets.label');

    Route::get('unload', UnloadController::class)->name('unload.index');
    Route::get('unload/map', ShowYardMapController::class)->name('unload.map');
    Route::get('unload/consignments/{consignment}/bay-board', ShowBayBoardController::class)->name('unload.bay-board');
    Route::get('unload/simulate-scan', SimulateUnloadScanController::class)->name('unload.simulate-scan');
    Route::post('unload/direction', DirectHandlingUnitController::class)->name('unload.direction');
    Route::post('unload/confirm', ConfirmHandlingUnitDropController::class)->name('unload.confirm');

    Route::get('admin/connotes', ShowConnoteReconciliationController::class)->name('admin.connotes');
    Route::post('admin/connotes/search', SearchConnotesController::class)->name('admin.connotes.search');

    Route::get('admin/flags', ShowCustomerFlagsController::class)->name('admin.flags');
    Route::post('admin/flags', StoreCustomerFlagController::class)->name('admin.flags.store');
    Route::delete('admin/flags/{customerFlag}', DestroyCustomerFlagController::class)->name('admin.flags.destroy');
    Route::get('admin/seals', ShowSealsController::class)->name('admin.seals');
    Route::post('admin/seals', StoreSealBatchesController::class)->name('admin.seals.store');
    Route::patch('admin/seals/{seal}', UpdateSealController::class)->name('admin.seals.update');
    Route::delete('admin/seals/manifests/{manifest}', DestroyManifestSealsController::class)->name('admin.seals.clear');
    Route::put('loading/manifests/{manifest}/movement-sheet', UpdateMovementSheetController::class)->name('loading.manifest.movement-sheet.update');

    Route::get('admin/photos', ShowPhotoImportController::class)->name('admin.photos');
    Route::post('admin/photos', StoreBulkTrailerPhotoController::class)->name('admin.photos.store');
    Route::post('admin/photos/folders', ListPhotoFoldersController::class)->name('admin.photos.folders');
    Route::patch('admin/manifests/{manifest}/trailer-number', UpdateManifestTrailerNumberController::class)->name('admin.manifests.trailer-number');
    Route::get('admin/photos/inbox', ListPhotoInboxController::class)->name('admin.photos.inbox');
    Route::get('admin/photos/inbox/{item}/file', ShowPhotoInboxFileController::class)->name('admin.photos.inbox.file');
    Route::delete('admin/photos/inbox/{item}', DestroyPhotoInboxItemController::class)->name('admin.photos.inbox.destroy');
    Route::get('admin/manifests/{manifest}/photos/{trailerPhoto}', ShowAdminTrailerPhotoController::class)->name('admin.manifests.photos.show');
    Route::get('admin/handling-unit-photos/{handlingUnitPhoto}', ShowHandlingUnitPhotoController::class)->name('admin.handling-unit-photos.show');

    Route::get('admin/yard-map', ShowAdminYardMapController::class)->name('admin.yard-map');
    Route::post('admin/yard-map', StoreYardLocationController::class)->name('admin.yard-map.store');
    Route::patch('admin/yard-map/{location}', UpdateYardLocationController::class)->name('admin.yard-map.update');
    Route::post('admin/yard-map/{location}/move', MoveYardLocationController::class)->name('admin.yard-map.move');

    Route::post('admin/manifests/{manifest}/reopen', ReopenManifestController::class)->name('admin.manifests.reopen');
    Route::get('admin/operations', ShowOperationsOverviewController::class)->name('admin.operations');
    Route::get('admin/operations/data', OperationsOverviewDataController::class)->name('admin.operations.data');

    Route::get('admin/manifests/{manifest}', ShowAdminManifestController::class)->name('admin.manifests.show');
    Route::patch('admin/manifests/{manifest}/driver', UpdateManifestDriverController::class)->name('admin.manifests.driver');
    Route::patch('admin/manifests/{manifest}/pallets/{handlingUnit}/dg-quantity', UpdateHandlingUnitDgQuantityController::class)->name('admin.manifests.dg-quantity');
    Route::post('admin/manifests/{manifest}/dg-import', ImportManifestDgQuantitiesController::class)->name('admin.manifests.dg-import');
    Route::get('admin/manifests/{manifest}/paperwork', ShowManifestPaperworkController::class)->name('admin.manifests.paperwork');
    Route::post('admin/manifests/{manifest}/paperwork/send', SendManifestPaperworkController::class)->name('admin.manifests.paperwork.send');
    Route::post('admin/manifests/{manifest}/broadcast', SendManifestBroadcastController::class)->name('admin.manifests.broadcast');

    Route::post('admin/damaged-freight/{handlingUnit}/attend', AttendDamagedFreightController::class)
        ->name('admin.damaged-freight.attend');
    Route::post('admin/damaged-freight/{handlingUnit}/clear', ClearDamagedFreightController::class)
        ->name('admin.damaged-freight.clear');

    Route::post('admin/trailer-faults/{trailerFault}/resolve', ResolveTrailerFaultController::class)
        ->name('admin.trailer-faults.resolve');

    Route::get('admin/trailer-faults/{trailerFault}/photo', ShowTrailerFaultPhotoController::class)
        ->name('admin.trailer-faults.photo');
});

require __DIR__.'/settings.php';
