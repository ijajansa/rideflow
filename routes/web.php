<?php
use App\Http\Controllers\AdminController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\BookingPanelController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\GpsController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\PanelController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\PushController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\TripController;
use Illuminate\Support\Facades\Route;

// Public portal (no login to browse)
Route::get('/', [PublicController::class,'home'])->name('home');
// Phase 6 SEO: city landing pages + dynamic sitemap/robots
Route::get('/bike-rental/{slug}', [PublicController::class,'city'])->name('city');
Route::get('/sitemap.xml', [PublicController::class,'sitemap']);
Route::get('/robots.txt', [PublicController::class,'robots']);
Route::get('/bikes/{bike}', [PublicController::class,'bike'])->name('bikes.public.show');
// Booking page is public to view the quote; login is required only to complete checkout.
Route::get('/bikes/{bike}/book', [CustomerController::class,'checkout'])->name('bikes.book');
Route::post('/webhooks/razorpay', [CustomerController::class,'razorpayWebhook']);
// GPS provider webhook (HMAC signature verified, no session)
Route::post('/webhooks/gps', [GpsController::class,'webhook']);

// Auth
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class,'showLogin'])->name('login');
    Route::post('/login', [AuthController::class,'login'])->middleware('throttle:20,1');
    Route::get('/register', [AuthController::class,'showRegister'])->name('register');
    Route::post('/register', [AuthController::class,'register'])->middleware('throttle:10,1');
});
Route::post('/logout', [AuthController::class,'logout'])->middleware('auth')->name('logout');
Route::get('/dashboard', fn() => redirect(auth()->user()->homePath()))->middleware('auth');

// Customer — frontend only, no sidebar panel
Route::middleware(['auth','role:customer'])->group(function () {
    Route::get('/my', fn() => redirect('/my/bookings'));
    Route::post('/bikes/{bike}/book', [CustomerController::class,'storeBooking'])->middleware('throttle:20,1');
    Route::get('/my/bookings', [CustomerController::class,'myBookings'])->name('customer.bookings');
    Route::get('/my/bookings/{booking}', [CustomerController::class,'myBooking']);
    Route::post('/my/bookings/{booking}/cancel', [CustomerController::class,'cancelBooking']);
    Route::get('/my/bookings/{booking}/trip/start', [TripController::class,'customerStartForm']);
    Route::post('/my/bookings/{booking}/trip/start', [TripController::class,'customerStart']);
    Route::get('/my/bookings/{booking}/trip/end', [TripController::class,'customerEndForm']);
    Route::post('/my/bookings/{booking}/trip/end', [TripController::class,'customerEnd']);
    Route::post('/my/bookings/{booking}/extension', [TripController::class,'customerRequestExtension']);
    Route::get('/my/bookings/{booking}/location', [GpsController::class,'customerLocation']);
    Route::get('/my/profile', [CustomerController::class,'profile']);
    Route::put('/my/profile', [CustomerController::class,'updateProfile']);
    Route::get('/my/documents', [CustomerController::class,'documents']);
    Route::post('/my/documents', [CustomerController::class,'storeDocument']);
    Route::get('/my/notifications', [CustomerController::class,'notifications']);
    Route::post('/my/notifications/read', [CustomerController::class,'markNotificationsRead']);
});
Route::middleware('auth')->group(function () {
    Route::post('/push/subscriptions', [PushController::class,'subscribe'])->middleware('throttle:30,1');
    Route::delete('/push/subscriptions', [PushController::class,'unsubscribe'])->middleware('throttle:30,1');
    Route::get('/bookings/{booking}/receipt', [CustomerController::class,'receipt']);
    Route::get('/documents/{document}/download', [CustomerController::class,'downloadDocument']);
    Route::get('/trip-photos/{photo}', [TripController::class,'photo']);
    Route::get('/bookings/{booking}/settlement', [TripController::class,'settlementReceipt']);
});

// Superadmin backend panel (Han blue gradient)
Route::middleware(['auth','role:superadmin'])->prefix('admin')->group(function () {
    Route::get('/', [AdminController::class,'dashboard'])->name('admin.dashboard');
    Route::get('/vendors', [AdminController::class,'vendors']);
    Route::post('/vendors', [AdminController::class,'storeVendor']);
    Route::put('/vendors/{vendor}', [AdminController::class,'updateVendor']);
    Route::delete('/vendors/{vendor}', [AdminController::class,'destroyVendor']);
    Route::get('/stores', [AdminController::class,'stores']);
    Route::post('/stores', [AdminController::class,'storeStore']);
    Route::put('/stores/{store}', [AdminController::class,'updateStore']);
    Route::delete('/stores/{store}', [AdminController::class,'destroyStore']);
    Route::get('/categories', [AdminController::class,'categories']);
    Route::post('/categories', [AdminController::class,'storeCategory']);
    Route::put('/categories/{category}', [AdminController::class,'updateCategory']);
    Route::delete('/categories/{category}', [AdminController::class,'destroyCategory']);
    // Superadmin parity: full bike CRUD in any store, same as vendor
    Route::get('/bikes', [PanelController::class,'bikes']);
    Route::get('/bikes/create', [PanelController::class,'createBike']);
    Route::post('/bikes', [PanelController::class,'storeBike']);
    Route::get('/bikes/{bike}', [PanelController::class,'showBike']);
    Route::get('/bikes/{bike}/edit', [PanelController::class,'editBike']);
    Route::put('/bikes/{bike}', [PanelController::class,'updateBike']);
    Route::delete('/bikes/{bike}', [PanelController::class,'destroyBike']);
    Route::get('/deliveries', [OperationsController::class,'deliveries']);
    Route::post('/deliveries/{task}', [OperationsController::class,'updateDelivery']);
    Route::get('/earnings', [OperationsController::class,'earnings']);
    Route::get('/earnings/export', [OperationsController::class,'exportEarnings']);
    Route::post('/earnings/payouts', [OperationsController::class,'storePayout']);
    Route::post('/vendors/{vendor}/commission', [OperationsController::class,'updateCommission']);
    Route::get('/bookings', [BookingPanelController::class,'index']);
    Route::get('/bookings/create', [BookingPanelController::class,'createWalkIn']);
    Route::post('/bookings', [BookingPanelController::class,'storeWalkIn']);
    Route::get('/bookings/{booking}', [BookingPanelController::class,'show']);
    Route::post('/bookings/{booking}/confirm', [BookingPanelController::class,'confirm']);
    Route::post('/bookings/{booking}/documents/{document}/verify', [BookingPanelController::class,'verifyDocument']);
    Route::post('/bookings/{booking}/documents/{document}/reject', [BookingPanelController::class,'rejectDocument']);
    Route::post('/bookings/{booking}/reject', [BookingPanelController::class,'reject']);
    Route::post('/bookings/{booking}/cancel', [BookingPanelController::class,'cancel']);
    Route::get('/trips', [TripController::class,'tripsIndex']);
    Route::get('/bookings/{booking}/trip/start', [TripController::class,'panelStartForm']);
    Route::post('/bookings/{booking}/trip/start', [TripController::class,'panelStart']);
    Route::get('/bookings/{booking}/trip/end', [TripController::class,'panelEndForm']);
    Route::post('/bookings/{booking}/trip/end', [TripController::class,'panelEnd']);
    Route::post('/bookings/{booking}/damage', [TripController::class,'addDamage']);
    Route::delete('/bookings/{booking}/damage/{damage}', [TripController::class,'removeDamage']);
    Route::post('/bookings/{booking}/settlement/approve', [TripController::class,'approveSettlement']);
    Route::post('/bookings/{booking}/complete', [TripController::class,'complete']);
    Route::post('/bookings/{booking}/extensions/{extension}/approve', [TripController::class,'approveExtension']);
    Route::post('/bookings/{booking}/extensions/{extension}/reject', [TripController::class,'rejectExtension']);
    Route::post('/bookings/{booking}/extend', [TripController::class,'extendDirectly']);
    Route::get('/gps', [GpsController::class,'fleet']);
    Route::get('/gps/fleet-data', [GpsController::class,'fleetData']);
    Route::get('/gps/alerts', [GpsController::class,'alerts']);
    Route::post('/gps/alerts/{alert}/acknowledge', [GpsController::class,'acknowledge']);
    Route::post('/gps/simulate', [GpsController::class,'simulate']);
    Route::get('/gps/bikes/{bike}', [GpsController::class,'bike']);
    Route::post('/gps/bikes/{bike}/command', [GpsController::class,'command']);
    Route::get('/reports', [ReportsController::class,'index']);
    Route::get('/reports/export', [ReportsController::class,'export']);
    Route::get('/new-bookings', [PushController::class,'newBookings'])->middleware('throttle:120,1');
    Route::get('/settings', [AdminController::class,'settings']);
    Route::put('/settings', [AdminController::class,'updateSettings']);
});

// Vendor + store manager backend panel
Route::middleware(['auth','role:vendor,store_manager,delivery_staff'])->prefix('panel')->group(function () {
    Route::get('/deliveries', [OperationsController::class,'deliveries']);
    Route::post('/deliveries/{task}', [OperationsController::class,'updateDelivery']);
    Route::middleware('not_delivery_staff')->group(function () {
    Route::get('/', [PanelController::class,'dashboard'])->name('panel.dashboard');
    Route::get('/earnings', [OperationsController::class,'earnings']);
    Route::get('/earnings/export', [OperationsController::class,'exportEarnings']);
    Route::get('/reports', [ReportsController::class,'index']);
    Route::get('/reports/export', [ReportsController::class,'export']);
    Route::get('/new-bookings', [PushController::class,'newBookings'])->middleware('throttle:120,1');
    Route::get('/stores', [PanelController::class,'stores']);
    Route::put('/stores/{store}', [PanelController::class,'updateStore']);
    Route::get('/categories', [PanelController::class,'categories']);
    Route::get('/bikes', [PanelController::class,'bikes']);
    Route::get('/bikes/create', [PanelController::class,'createBike']);
    Route::post('/bikes', [PanelController::class,'storeBike']);
    Route::get('/bikes/{bike}', [PanelController::class,'showBike']);
    Route::get('/bikes/{bike}/edit', [PanelController::class,'editBike']);
    Route::put('/bikes/{bike}', [PanelController::class,'updateBike']);
    Route::delete('/bikes/{bike}', [PanelController::class,'destroyBike']);
    Route::get('/bookings', [BookingPanelController::class,'index']);
    Route::get('/bookings/create', [BookingPanelController::class,'createWalkIn']);
    Route::post('/bookings', [BookingPanelController::class,'storeWalkIn']);
    Route::get('/bookings/{booking}', [BookingPanelController::class,'show']);
    Route::post('/bookings/{booking}/confirm', [BookingPanelController::class,'confirm']);
    Route::post('/bookings/{booking}/documents/{document}/verify', [BookingPanelController::class,'verifyDocument']);
    Route::post('/bookings/{booking}/documents/{document}/reject', [BookingPanelController::class,'rejectDocument']);
    Route::post('/bookings/{booking}/reject', [BookingPanelController::class,'reject']);
    Route::post('/bookings/{booking}/cancel', [BookingPanelController::class,'cancel']);
    Route::get('/gps', [GpsController::class,'fleet']);
    Route::get('/gps/fleet-data', [GpsController::class,'fleetData']);
    Route::get('/gps/alerts', [GpsController::class,'alerts']);
    Route::post('/gps/alerts/{alert}/acknowledge', [GpsController::class,'acknowledge']);
    Route::post('/gps/simulate', [GpsController::class,'simulate']);
    Route::get('/gps/bikes/{bike}', [GpsController::class,'bike']);
    Route::post('/gps/bikes/{bike}/command', [GpsController::class,'command']);
    Route::get('/trips', [TripController::class,'tripsIndex']);
    Route::get('/bookings/{booking}/trip/start', [TripController::class,'panelStartForm']);
    Route::post('/bookings/{booking}/trip/start', [TripController::class,'panelStart']);
    Route::get('/bookings/{booking}/trip/end', [TripController::class,'panelEndForm']);
    Route::post('/bookings/{booking}/trip/end', [TripController::class,'panelEnd']);
    Route::post('/bookings/{booking}/damage', [TripController::class,'addDamage']);
    Route::delete('/bookings/{booking}/damage/{damage}', [TripController::class,'removeDamage']);
    Route::post('/bookings/{booking}/settlement/approve', [TripController::class,'approveSettlement']);
    Route::post('/bookings/{booking}/complete', [TripController::class,'complete']);
    Route::post('/bookings/{booking}/extensions/{extension}/approve', [TripController::class,'approveExtension']);
    Route::post('/bookings/{booking}/extensions/{extension}/reject', [TripController::class,'rejectExtension']);
    Route::post('/bookings/{booking}/extend', [TripController::class,'extendDirectly']);
    });
});
