<?php
use App\Http\Controllers\AdminController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\BookingPanelController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\GpsController;
use App\Http\Controllers\MarketplaceController;
use App\Http\Controllers\MarketplacePanelController;
use App\Http\Controllers\OperationsController;
use App\Http\Controllers\PartOrdersPanelController;
use App\Http\Controllers\PartsShopController;
use App\Http\Controllers\PanelController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\PushController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\ServicingController;
use App\Http\Controllers\SparePartsController;
use App\Http\Controllers\TripController;
use Illuminate\Support\Facades\Route;

// Public portal (no login to browse)
Route::get('/', [PublicController::class,'home'])->name('home');
// Phase 6 SEO: city landing pages + dynamic sitemap/robots
Route::get('/bike-rental/{slug}', [PublicController::class,'city'])->name('city');
// Phase 8 car rental: same engine, car URLs.
Route::get('/car-rental/{slug}', [PublicController::class,'city'])->defaults('vehicle','car')->name('city.car');
Route::get('/sitemap.xml', [PublicController::class,'sitemap']);
Route::get('/robots.txt', [PublicController::class,'robots']);
Route::get('/bikes/{bike}', [PublicController::class,'bike'])->name('bikes.public.show');
Route::get('/cars/{bike}', [PublicController::class,'bike'])->name('cars.public.show');
// Phase 7: Book a Service page is public to browse packages/stores; login to book.
Route::get('/book-service', [ServicingController::class,'bookService'])->name('service.book');
// Phase 11 customer spare-parts shop — browse + guest cart public, login at checkout.
Route::get('/parts', [PartsShopController::class,'index'])->name('parts.shop');
Route::get('/parts/cart', [PartsShopController::class,'cart'])->name('parts.cart');
Route::get('/parts/checkout', [PartsShopController::class,'checkout'])->name('parts.checkout');
Route::post('/parts/cart/validate', [PartsShopController::class,'validateCart'])->middleware('throttle:60,1');
Route::get('/parts/{part}', [PartsShopController::class,'show'])->name('parts.show');
// Booking page is public to view the quote; login is required only to complete checkout.
Route::get('/bikes/{bike}/book', [CustomerController::class,'checkout'])->name('bikes.book');
Route::get('/cars/{bike}/book', [CustomerController::class,'checkout'])->name('cars.book');
Route::post('/webhooks/razorpay', [CustomerController::class,'razorpayWebhook']);
// GPS provider webhook (HMAC signature verified, no session)
Route::post('/webhooks/gps', [GpsController::class,'webhook']);


// Phase 9 buy/sell marketplace (OLX-style) — browse public, login to sell/offer/chat
Route::get('/buy', [MarketplaceController::class,'index'])->name('marketplace.index');
Route::get('/buy/{listing}', [MarketplaceController::class,'show'])->name('marketplace.show');
Route::middleware(['auth','role:customer,vendor,superadmin,store_manager'])->group(function () {
    Route::post('/buy/{listing}/favourite', [MarketplaceController::class,'toggleFavourite']);
    Route::post('/buy/{listing}/report', [MarketplaceController::class,'report'])->middleware('throttle:20,1');
    Route::post('/buy/{listing}/offers', [MarketplaceController::class,'makeOffer'])->middleware('throttle:30,1');
    Route::post('/buy/{listing}/chat', [MarketplaceController::class,'startChat']);
    Route::get('/sell', [MarketplaceController::class,'sellForm'])->name('marketplace.sell');
    Route::post('/sell', [MarketplaceController::class,'storeListing'])->middleware('throttle:20,1');
    Route::get('/my/listings', [MarketplaceController::class,'myListings']);
    Route::get('/my/listings/{listing}/edit', [MarketplaceController::class,'editListing']);
    Route::put('/my/listings/{listing}', [MarketplaceController::class,'updateListing']);
    Route::post('/my/listings/{listing}', [MarketplaceController::class,'updateListing']);
    Route::post('/my/listings/{listing}/submit', [MarketplaceController::class,'submitListing']);
    Route::post('/my/listings/{listing}/renew', [MarketplaceController::class,'renewListing']);
    Route::post('/my/listings/{listing}/mark-sold', [MarketplaceController::class,'markSold']);
    Route::delete('/my/listings/{listing}', [MarketplaceController::class,'destroyListing']);
    Route::get('/my/offers', [MarketplaceController::class,'myOffers']);
    Route::post('/my/offers/{offer}/accept', [MarketplaceController::class,'acceptOffer']);
    Route::post('/my/offers/{offer}/reject', [MarketplaceController::class,'rejectOffer']);
    Route::post('/my/offers/{offer}/counter', [MarketplaceController::class,'counterOffer']);
    Route::post('/my/offers/{offer}/accept-counter', [MarketplaceController::class,'acceptCounter']);
    Route::post('/my/offers/{offer}/withdraw', [MarketplaceController::class,'withdrawOffer']);
    Route::get('/my/deals', [MarketplaceController::class,'myDeals']);
    Route::get('/my/deals/{deal}', [MarketplaceController::class,'showDeal']);
    Route::post('/my/deals/{deal}/meeting', [MarketplaceController::class,'dealMeeting']);
    Route::post('/my/deals/{deal}/token', [MarketplaceController::class,'dealToken']);
    Route::post('/my/deals/{deal}/confirm-complete', [MarketplaceController::class,'dealConfirmComplete']);
    Route::post('/my/deals/{deal}/cancel', [MarketplaceController::class,'dealCancel']);
    Route::post('/my/deals/{deal}/review', [MarketplaceController::class,'dealReview']);
    Route::get('/my/chats', [MarketplaceController::class,'conversations']);
    Route::get('/my/chats/{conversation}', [MarketplaceController::class,'showConversation']);
    Route::post('/my/chats/{conversation}/messages', [MarketplaceController::class,'sendMessage'])->middleware('throttle:60,1');
    // Phase 10 polling fallback + read receipts (socket is primary transport)
    Route::get('/my/chats/{conversation}/messages', [MarketplaceController::class,'pollMessages'])->middleware('throttle:120,1');
    Route::post('/my/chats/{conversation}/read', [MarketplaceController::class,'markRead'])->middleware('throttle:120,1');
    Route::post('/my/chats/{conversation}/block', [MarketplaceController::class,'blockUser']);
});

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
    Route::post('/cars/{bike}/book', [CustomerController::class,'storeBooking'])->middleware('throttle:20,1');
    Route::get('/my/bookings', [CustomerController::class,'myBookings'])->name('customer.bookings');
    Route::get('/my/bookings/{booking}', [CustomerController::class,'myBooking']);
    Route::post('/my/bookings/{booking}/cancel', [CustomerController::class,'cancelBooking']);
    Route::get('/my/bookings/{booking}/trip/start', [TripController::class,'customerStartForm']);
    Route::post('/my/bookings/{booking}/trip/start', [TripController::class,'customerStart']);
    Route::get('/my/bookings/{booking}/trip/end', [TripController::class,'customerEndForm']);
    Route::post('/my/bookings/{booking}/trip/end', [TripController::class,'customerEnd']);
    Route::post('/my/bookings/{booking}/extension', [TripController::class,'customerRequestExtension']);
    Route::get('/my/bookings/{booking}/location', [GpsController::class,'customerLocation']);
    Route::post('/book-service', [ServicingController::class,'storeServiceBooking'])->middleware('throttle:20,1');
    Route::get('/my/services', [ServicingController::class,'myServices'])->name('customer.services');
    Route::get('/my/services/{job}', [ServicingController::class,'myService']);
    Route::post('/my/services/{job}/approve-estimate', [ServicingController::class,'approveEstimateCustomer']);
    Route::post('/my/services/{job}/reject-estimate', [ServicingController::class,'rejectEstimateCustomer']);
    Route::get('/my/services/{job}/invoice', [ServicingController::class,'myServiceInvoice']);
    Route::get('/my/profile', [CustomerController::class,'profile']);
    Route::put('/my/profile', [CustomerController::class,'updateProfile']);
    Route::get('/my/documents', [CustomerController::class,'documents']);
    Route::post('/my/documents', [CustomerController::class,'storeDocument']);
    Route::post('/parts/checkout', [PartsShopController::class,'storeOrder'])->middleware('throttle:20,1');
    Route::get('/my/part-orders', [PartsShopController::class,'myOrders'])->name('customer.partOrders');
    Route::get('/my/part-orders/{order}', [PartsShopController::class,'myOrder']);
    Route::post('/my/part-orders/{order}/cancel', [PartsShopController::class,'cancelOrder']);
    Route::post('/my/part-orders/{order}/reorder', [PartsShopController::class,'reorder']);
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
    Route::get('/part-orders/{order}/invoice', [PartsShopController::class,'invoice']);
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
    Route::get('/cars', fn() => redirect('/admin/bikes?vehicle_type=car'));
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
    // Phase 7 servicing + spare parts (superadmin, all stores)
    Route::get('/servicing', [ServicingController::class,'index']);
    Route::post('/servicing/packages', [ServicingController::class,'storePackage']);
    Route::put('/servicing/packages/{package}', [ServicingController::class,'updatePackage']);
    Route::delete('/servicing/packages/{package}', [ServicingController::class,'destroyPackage']);
    Route::get('/job-cards', [ServicingController::class,'jobs']);
    Route::post('/job-cards', [ServicingController::class,'storeJob']);
    Route::get('/job-cards/{job}', [ServicingController::class,'showJob']);
    Route::post('/job-cards/{job}/transition', [ServicingController::class,'transition']);
    Route::post('/job-cards/{job}/mechanic', [ServicingController::class,'assignMechanic']);
    Route::post('/job-cards/{job}/items', [ServicingController::class,'addItem']);
    Route::delete('/job-cards/{job}/items/{item}', [ServicingController::class,'removeItem']);
    Route::post('/job-cards/{job}/approve-estimate', [ServicingController::class,'approveEstimateCounter']);
    Route::post('/job-cards/{job}/payment', [ServicingController::class,'recordPayment']);
    Route::get('/job-cards/{job}/invoice', [ServicingController::class,'jobInvoice']);
    Route::post('/bikes/{bike}/send-to-service', [ServicingController::class,'sendBikeToService']);
    Route::get('/spare-parts', [SparePartsController::class,'index']);
    Route::post('/spare-parts', [SparePartsController::class,'store']);
    Route::put('/spare-parts/{part}', [SparePartsController::class,'update']);
    Route::post('/spare-parts/{part}', [SparePartsController::class,'update']); // multipart photo upload
    Route::delete('/spare-parts/{part}', [SparePartsController::class,'destroy']);
    Route::post('/spare-parts/{part}/stock-in', [SparePartsController::class,'stockIn']);
    Route::post('/spare-parts/{part}/adjust', [SparePartsController::class,'adjust']);
    Route::get('/part-sales', [SparePartsController::class,'sales']);
    Route::post('/part-sales', [SparePartsController::class,'storeSale']);
    Route::get('/part-sales/{sale}/invoice', [SparePartsController::class,'saleInvoice']);
    Route::get('/part-orders', [PartOrdersPanelController::class,'index']);
    Route::get('/part-orders/{order}', [PartOrdersPanelController::class,'show']);
    Route::post('/part-orders/{order}/transition', [PartOrdersPanelController::class,'transition']);
    // Phase 9 marketplace moderation (superadmin)
    Route::get('/marketplace', [MarketplacePanelController::class,'index']);
    Route::post('/marketplace/listings/{listing}/approve', [MarketplacePanelController::class,'approve']);
    Route::post('/marketplace/listings/{listing}/reject', [MarketplacePanelController::class,'reject']);
    Route::post('/marketplace/listings/{listing}/feature', [MarketplacePanelController::class,'feature']);
    Route::post('/marketplace/listings/{listing}/fee', [MarketplacePanelController::class,'recordFee']);
    Route::post('/marketplace/reports/{report}/resolve', [MarketplacePanelController::class,'resolveReport']);
    Route::post('/marketplace/settings', [MarketplacePanelController::class,'updateSettings']);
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
    Route::get('/marketplace', [MarketplacePanelController::class,'index']);
    Route::get('/new-bookings', [PushController::class,'newBookings'])->middleware('throttle:120,1');
    Route::get('/stores', [PanelController::class,'stores']);
    Route::put('/stores/{store}', [PanelController::class,'updateStore']);
    Route::get('/categories', [PanelController::class,'categories']);
    Route::get('/cars', fn() => redirect('/panel/bikes?vehicle_type=car'));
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
    // Phase 7 servicing + spare parts (vendor/manager, own stores)
    Route::get('/servicing', [ServicingController::class,'index']);
    Route::post('/servicing/packages', [ServicingController::class,'storePackage']);
    Route::put('/servicing/packages/{package}', [ServicingController::class,'updatePackage']);
    Route::delete('/servicing/packages/{package}', [ServicingController::class,'destroyPackage']);
    Route::get('/job-cards', [ServicingController::class,'jobs']);
    Route::post('/job-cards', [ServicingController::class,'storeJob']);
    Route::get('/job-cards/{job}', [ServicingController::class,'showJob']);
    Route::post('/job-cards/{job}/transition', [ServicingController::class,'transition']);
    Route::post('/job-cards/{job}/mechanic', [ServicingController::class,'assignMechanic']);
    Route::post('/job-cards/{job}/items', [ServicingController::class,'addItem']);
    Route::delete('/job-cards/{job}/items/{item}', [ServicingController::class,'removeItem']);
    Route::post('/job-cards/{job}/approve-estimate', [ServicingController::class,'approveEstimateCounter']);
    Route::post('/job-cards/{job}/payment', [ServicingController::class,'recordPayment']);
    Route::get('/job-cards/{job}/invoice', [ServicingController::class,'jobInvoice']);
    Route::post('/bikes/{bike}/send-to-service', [ServicingController::class,'sendBikeToService']);
    Route::get('/spare-parts', [SparePartsController::class,'index']);
    Route::post('/spare-parts', [SparePartsController::class,'store']);
    Route::put('/spare-parts/{part}', [SparePartsController::class,'update']);
    Route::post('/spare-parts/{part}', [SparePartsController::class,'update']); // multipart photo upload
    Route::delete('/spare-parts/{part}', [SparePartsController::class,'destroy']);
    Route::post('/spare-parts/{part}/stock-in', [SparePartsController::class,'stockIn']);
    Route::post('/spare-parts/{part}/adjust', [SparePartsController::class,'adjust']);
    Route::get('/part-sales', [SparePartsController::class,'sales']);
    Route::post('/part-sales', [SparePartsController::class,'storeSale']);
    Route::get('/part-sales/{sale}/invoice', [SparePartsController::class,'saleInvoice']);
    Route::get('/part-orders', [PartOrdersPanelController::class,'index']);
    Route::get('/part-orders/{order}', [PartOrdersPanelController::class,'show']);
    Route::post('/part-orders/{order}/transition', [PartOrdersPanelController::class,'transition']);
    });
});
