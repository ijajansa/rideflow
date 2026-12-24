<?php
namespace Database\Seeders;
use App\Models\Bike;
use App\Models\Booking;
use App\Models\CustomerDocument;
use App\Models\DeliveryTask;
use App\Models\VendorPayout;
use App\Models\TripPhoto;
use App\Models\DamageItem;
use App\Models\GpsAlert;
use App\Models\GpsCommand;
use App\Models\GpsLocation;
use App\Models\BookingExtension;
use App\Models\BikeCategory;
use App\Models\PlatformSetting;
use App\Models\Store;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/** Idempotent: every record keyed by a natural key, safe to re-run. Fictional demo data. */
class DatabaseSeeder extends Seeder {
    public function run(): void {
        // Insert defaults only when missing — never overwrite admin settings on re-seed.
        foreach (PlatformSetting::defaults() as $k=>$v) {
            PlatformSetting::firstOrCreate(['key'=>$k], ['value'=>$v]);
        }
        $pw = Hash::make('password');
        User::updateOrCreate(['email'=>'superadmin@rideflow.test'], ['name'=>'RideFlow Superadmin','role'=>'superadmin','status'=>'active','password'=>$pw]);

        $categories = [];
        foreach ([
            ['Scooter','Easy city scooters — gearless, light, perfect for daily runs.',99,799,3999,3000],
            ['Commuter','Fuel-sipping commuter bikes for office and errands.',129,999,4999,4000],
            ['Sports','Sharp sports bikes for weekend thrills.',299,2499,11999,10000],
            ['Cruiser','Relaxed cruisers built for long highway rides.',249,1999,9999,8000],
            ['Electric','Silent electric rides, charged and ready.',119,899,4499,5000],
        ] as $i=>[$name,$desc,$h,$d,$w,$dep]) {
            $categories[$name] = BikeCategory::updateOrCreate(['slug'=>strtolower($name)],
                ['name'=>$name,'vehicle_type'=>'bike','description'=>$desc,'hourly_price'=>$h,'daily_price'=>$d,'weekly_price'=>$w,'deposit_amount'=>$dep,'is_active'=>true,'sort_order'=>$i+1]);
        }

        $vendorA = Vendor::updateOrCreate(['slug'=>'deccan-rides'], ['name'=>'Deccan Rides','email'=>'hello@deccanrides.example','phone'=>'+91 98220 11111','status'=>'active']);
        $vendorB = Vendor::updateOrCreate(['slug'=>'southwheel-rentals'], ['name'=>'SouthWheel Rentals','email'=>'hello@southwheel.example','phone'=>'+91 98450 22222','status'=>'active']);
        User::updateOrCreate(['email'=>'vendor@deccanrides.test'], ['name'=>'Arjun Deccan','role'=>'vendor','vendor_id'=>$vendorA->id,'status'=>'active','password'=>$pw]);
        User::updateOrCreate(['email'=>'vendor@southwheel.test'], ['name'=>'Meera South','role'=>'vendor','vendor_id'=>$vendorB->id,'status'=>'active','password'=>$pw]);

        $pune = Store::updateOrCreate(['vendor_id'=>$vendorA->id,'name'=>'Deccan Rides — Koregaon Park'],
            ['city'=>'Pune','address'=>'Lane 7, Koregaon Park, Pune 411001','phone'=>'+91 98220 11112','email'=>'pune@deccanrides.example','delivery_charge'=>299,'is_active'=>true]);
        $blr = Store::updateOrCreate(['vendor_id'=>$vendorB->id,'name'=>'SouthWheel — Indiranagar'],
            ['city'=>'Bengaluru','address'=>'100 Feet Road, Indiranagar, Bengaluru 560038','phone'=>'+91 98450 22223','email'=>'blr@southwheel.example','delivery_charge'=>349,'is_active'=>true]);
        $hyd = Store::updateOrCreate(['vendor_id'=>$vendorB->id,'name'=>'SouthWheel — Hitech City'],
            ['city'=>'Hyderabad','address'=>'Cyber Towers Road, Hitech City, Hyderabad 500081','phone'=>'+91 98450 22224','email'=>'hyd@southwheel.example','delivery_charge'=>249,'is_active'=>true]);

        User::updateOrCreate(['email'=>'manager@pune.rideflow.test'], ['name'=>'Pune Store Manager','role'=>'store_manager','vendor_id'=>$vendorA->id,'store_id'=>$pune->id,'status'=>'active','password'=>$pw]);
$customer = User::updateOrCreate(['email'=>'customer@rideflow.test'], ['name'=>'Demo Customer','role'=>'customer','phone'=>'+91 90000 33333','address'=>'Flat 4B, Baner Road','city'=>'Pune','pincode'=>'411045','status'=>'active','password'=>$pw]);
        $customer2 = User::updateOrCreate(['email'=>'priya@rideflow.test'], ['name'=>'Priya Nair','role'=>'customer','phone'=>'+91 98470 44444','city'=>'Bengaluru','pincode'=>'560038','status'=>'active','password'=>$pw]);

        // [store, category, name, model, reg, year, fuel, transmission, cc, status, odometer]
        $bikes = [
            [$pune,'Scooter','Honda Activa 6G','Activa 6G DLX','MH12RF1001',2023,'petrol','automatic',110,'available',8420],
            [$pune,'Scooter','TVS Jupiter','Jupiter 125','MH12RF1002',2024,'petrol','automatic',125,'available',3110],
            [$pune,'Commuter','Hero Splendor+','Splendor Plus','MH12RF1003',2022,'petrol','manual',97,'available',18930],
            [$pune,'Commuter','Honda Shine','Shine 125','MH12RF1004',2023,'petrol','manual',125,'on_trip',12450],
            [$pune,'Sports','KTM Duke 200','200 Duke','MH12RF1005',2024,'petrol','manual',200,'available',5620],
            [$pune,'Cruiser','Royal Enfield Classic 350','Classic 350','MH12RF1006',2023,'petrol','manual',349,'available',9870],
            [$pune,'Electric','Ola S1 Pro','S1 Pro Gen2','MH12RF1007',2024,'electric','automatic',null,'maintenance',4210],
            [$blr,'Scooter','Suzuki Access 125','Access 125','KA05RF2001',2023,'petrol','automatic',125,'available',7650],
            [$blr,'Commuter','Bajaj Pulsar 150','Pulsar 150','KA05RF2002',2022,'petrol','manual',150,'available',21340],
            [$blr,'Sports','Yamaha MT-15','MT-15 V2','KA05RF2003',2024,'petrol','manual',155,'available',4980],
            [$blr,'Sports','KTM RC 390','RC 390','KA05RF2004',2023,'petrol','manual',373,'on_trip',11230],
            [$blr,'Cruiser','Royal Enfield Meteor 350','Meteor 350','KA05RF2005',2023,'petrol','manual',349,'available',13480],
            [$blr,'Electric','Ather 450X','450X','KA05RF2006',2024,'electric','automatic',null,'available',2890],
            [$hyd,'Scooter','Honda Dio','Dio DLX','TS09RF3001',2023,'petrol','automatic',110,'available',6540],
            [$hyd,'Commuter','TVS Apache RTR 160','Apache RTR 160 4V','TS09RF3002',2023,'petrol','manual',160,'available',10210],
            [$hyd,'Cruiser','Jawa 42','42 Bobber','TS09RF3003',2022,'petrol','manual',334,'maintenance',15870],
            [$hyd,'Sports','Bajaj Dominar 400','Dominar 400','TS09RF3004',2024,'petrol','manual',373,'available',3760],
            [$hyd,'Electric','TVS iQube','iQube S','TS09RF3005',2024,'electric','automatic',null,'inactive',1980],
        ];
        foreach ($bikes as $i=>[$store,$cat,$name,$model,$reg,$year,$fuel,$trans,$cc,$status,$odo]) {
            Bike::updateOrCreate(['registration_number'=>$reg], [
                'store_id'=>$store->id,'category_id'=>$categories[$cat]->id,'name'=>$name,'model'=>$model,'year'=>$year,
                'fuel'=>$fuel,'transmission'=>$trans,'cc'=>$cc,'odometer'=>$odo,'status'=>$status,
                'image_path'=>'/images/bikes/'.strtolower($cat).'.jpg',
                'insurance_expiry'=>now()->addMonths(4+($i%7))->toDateString(),
                'puc_expiry'=> $i===4 ? now()->addDays(12)->toDateString() : now()->addMonths(2+($i%5))->toDateString(),
                'rc_expiry'=>now()->addYears(3+($i%5))->toDateString(),
                'gps_device_id'=>Bike::where('registration_number',$reg)->value('gps_device_id') ?? ($reg==='TS09RF3005' ? null : 'GPS-RF-'.substr($reg,-4)),
                'description'=>$name.' — well maintained, sanitised before every trip. Helmet included.',
            ]);
        }

        // ---- Phase 8 demo: car categories (superadmin pricing + rental terms) + car fleet ----
        // [name, slug, desc, hourly, daily, weekly, deposit, km/day, extra-km ₹, driver ₹/day]
        $carCategories = [];
        foreach ([
            ['Hatchback','hatchback','Easy city hatchbacks — Swift, i20, Baleno class.',199,1499,7999,5000,250,8,800],
            ['Sedan','sedan','Comfortable sedans for family and business trips.',249,1999,10999,7000,250,10,900],
            ['SUV','suv','High-riding SUVs — Creta, Seltos, Scorpio class.',399,2999,16999,10000,300,12,1000],
            ['MUV / Innova','muv-innova','7-seater people movers for group and airport runs.',449,3499,19999,12000,300,14,1200],
            ['Luxury','luxury','Premium German luxury — chauffeur-grade comfort.',999,7999,44999,50000,200,40,2000],
            ['Electric Car','electric-car','Silent electric cars, charged and ready.',299,2299,12999,10000,250,10,900],
        ] as $i=>[$name,$slug,$desc,$h,$d,$w,$dep,$kmDay,$extraKm,$driverDay]) {
            $carCategories[$name] = BikeCategory::updateOrCreate(['slug'=>$slug],
                ['name'=>$name,'vehicle_type'=>'car','description'=>$desc,'hourly_price'=>$h,'daily_price'=>$d,
                 'weekly_price'=>$w,'deposit_amount'=>$dep,'km_per_day'=>$kmDay,'extra_km_charge'=>$extraKm,
                 'driver_available'=>true,'driver_charge_per_day'=>$driverDay,'is_active'=>true,'sort_order'=>11+$i]);
        }
        // [store, category, name, model, reg, year, fuel, transmission, cc, seats, luggage, doors, odometer, image, overrides]
        $cars = [
            [$pune,'Hatchback','Maruti Swift VXi','Swift VXi','MH12CR1001',2023,'petrol','manual',1197,5,2,5,18420,'swift',['km_per_day'=>200]],
            [$pune,'SUV','Hyundai Creta SX(O)','Creta SX(O) CRDi','MH12CR1002',2024,'diesel','automatic',1493,5,3,5,22110,'creta',[]],
            [$pune,'MUV / Innova','Toyota Innova Crysta 2.4 ZX','Innova Crysta ZX','MH12CR1003',2023,'diesel','manual',2393,7,4,5,45200,'innova',['driver_charge_per_day'=>1500]],
            [$pune,'Electric Car','Tata Nexon EV Max','Nexon EV Max XZ+','MH12CR1004',2024,'electric','automatic',null,5,2,5,9870,'nexon-ev',[]],
            [$pune,'Luxury','BMW 320d','320d Luxury Line','MH12CR1005',2023,'diesel','automatic',1995,5,3,4,31240,'bmw',['driver_available'=>false]],
            [$blr,'Hatchback','Hyundai i20 Asta','i20 Asta (O)','KA05CR2001',2024,'petrol','automatic',1197,5,2,5,12480,'i20',[]],
            [$blr,'Sedan','Hyundai Verna SX','Verna SX IVT','KA05CR2002',2023,'petrol','automatic',1497,5,3,4,19860,'verna',[]],
            [$blr,'SUV','Kia Seltos GTX+','Seltos GTX+ DCT','KA05CR2003',2024,'petrol','automatic',1482,5,3,5,15230,'seltos',[]],
            [$blr,'MUV / Innova','Maruti Ertiga ZXi CNG','Ertiga ZXi CNG','KA05CR2004',2023,'cng','manual',1462,7,3,5,28740,'ertiga',[]],
            [$blr,'Luxury','Audi A5 Sportback','A5 Sportback 40 TFSI','KA05CR2005',2023,'petrol','automatic',1984,5,3,4,26910,'audi',[]],
            [$hyd,'Hatchback','Maruti Baleno Alpha','Baleno Alpha AGS','TS09CR3001',2024,'petrol','automatic',1197,5,2,5,8640,'baleno',[]],
            [$hyd,'Sedan','Maruti Dzire ZXi','Dzire ZXi AMT','TS09CR3002',2022,'petrol','automatic',1197,5,2,4,34120,'dzire',[]],
            [$hyd,'SUV','Mahindra Scorpio-N Z8L','Scorpio-N Z8L 4WD','TS09CR3003',2024,'diesel','manual',2198,7,4,5,17650,'scorpio',[]],
            [$hyd,'Electric Car','MG ZS EV Exclusive','ZS EV Exclusive Pro','TS09CR3004',2024,'electric','automatic',null,5,3,5,11230,'mg-zs-ev',[]],
        ];
        foreach ($cars as $i=>[$store,$cat,$name,$model,$reg,$year,$fuel,$trans,$cc,$seats,$bags,$doors,$odo,$img,$overrides]) {
            Bike::updateOrCreate(['registration_number'=>$reg], [
                'store_id'=>$store->id,'category_id'=>$carCategories[$cat]->id,'vehicle_type'=>'car',
                'name'=>$name,'model'=>$model,'year'=>$year,'fuel'=>$fuel,'transmission'=>$trans,'cc'=>$cc,
                'seats'=>$seats,'ac'=>true,'luggage_bags'=>$bags,'doors'=>$doors,'odometer'=>$odo,'status'=>'available',
                'image_path'=>'/images/cars/'.$img.'.jpg',
                'insurance_expiry'=>now()->addMonths(5+($i%6))->toDateString(),
                'puc_expiry'=> $i===2 ? now()->addDays(18)->toDateString() : now()->addMonths(3+($i%4))->toDateString(),
                'rc_expiry'=>now()->addYears(4+($i%5))->toDateString(),
                'gps_device_id'=>Bike::where('registration_number',$reg)->value('gps_device_id') ?? 'GPS-RF-'.substr($reg,-4),
                'fastag_note'=>'FASTag fitted — tolls billed at actuals.',
                'description'=>$name.' — sanitised before every trip, AC serviced, FASTag fitted. '
                    .$seats.' seats, '.$bags.' bags, '.$cat.' category pricing with included km per day.',
                ...$overrides,
            ]);
        }

        // ---- Phase 2 demo: documents + bookings (idempotent by booking_code) ----
        foreach ([[$customer,'aadhaar','1234 5678 9012'],[$customer,'driving_licence','MH12 20240012345'],
                  [$customer2,'aadhaar','9876 5432 1098'],[$customer2,'driving_licence','KA05 20230098765']] as [$u,$type,$number]) {
            $path = 'customer-documents/'.$u->id.'/'.$type.'-demo.txt';
            if (!Storage::disk('local')->exists($path)) Storage::disk('local')->put($path, 'Demo '.$type.' document for '.$u->name.' (fictional).');
            CustomerDocument::updateOrCreate(['user_id'=>$u->id,'type'=>$type],
                ['number'=>$number,'file_path'=>$path,'status'=>'verified','verified_at'=>now()]);
        }
        $pricing = app(\App\Services\PricingService::class);
        $mkBooking = function (string $code, User $cust, string $reg, $start, $end, string $status, string $delivery, string $payMethod, string $source='online', string $driverOption='self_drive') use ($pricing) {
            $bike = Bike::where('registration_number',$reg)->with(['store','category'])->first();
            if (!$bike) return null;
            $hours = max(1, (int) ceil($start->diffInMinutes($end)/60));
            $q = $pricing->quote($bike->category, $hours);
            $deliveryCharge = $delivery === 'delivery' ? (float) $bike->store->delivery_charge : 0;
            $terms = $bike->rental_terms;
            $billedDays = \App\Services\BookingService::billedDays($hours);
            $driverCharge = $driverOption === 'with_driver' ? round($billedDays * $terms['driver_charge_per_day'], 2) : 0;
            $total = round($q['rent'] + $q['deposit'] + $deliveryCharge + $driverCharge, 2);
            $paid = $payMethod === 'pay_at_store' ? 0 : $total;
            return Booking::updateOrCreate(['booking_code'=>$code], [
                'customer_id'=>$cust->id,'bike_id'=>$bike->id,'store_id'=>$bike->store_id,'vendor_id'=>$bike->store->vendor_id,
                'source'=>$source,'status'=>$status,'starts_at'=>$start,'ends_at'=>$end,'duration_hours'=>$hours,
                'vehicle_type'=>$bike->vehicle_type ?? 'bike','driver_option'=>$driverOption,'driver_charge'=>$driverCharge,
                'km_per_day'=>$terms['km_per_day'],'extra_km_charge'=>$terms['extra_km_charge'],
                'included_km'=>$terms['km_per_day'] !== null ? $billedDays * (int) $terms['km_per_day'] : null,
                'price_breakdown'=>$q['breakdown'],'rent_amount'=>$q['rent'],'deposit_amount'=>$q['deposit'],
                'delivery_type'=>$delivery,'delivery_charge'=>$deliveryCharge,
                'delivery_address'=>$delivery==='delivery' ? $cust->address ?? 'Home address on file' : null,
                'delivery_pincode'=>$delivery==='delivery' ? $cust->pincode : null,
                'total_amount'=>$total,'amount_paid'=>$status==='cancelled' ? $paid : $paid,
                'payment_status'=>$status==='cancelled' ? 'refunded' : ($paid > 0 ? 'paid' : 'pay_at_store'),
                'payment_method'=>$payMethod,'payment_reference'=>$paid > 0 ? 'TEST-DEMO'.$code : null,
                'cancelled_at'=>$status==='cancelled' ? now()->subDays(2) : null,
                'refund_amount'=>$status==='cancelled' ? $paid : 0,
                'created_by'=>$cust->id,
            ]);
        };
        $mkBooking('RFDEMO001', $customer, 'MH12RF1001', now()->addDays(2)->setTime(10,0), now()->addDays(4)->setTime(10,0), 'confirmed', 'pickup', 'test');
        $mkBooking('RFDEMO002', $customer, 'MH12RF1005', now()->subHours(5), now()->addDays(1)->setTime(18,0), 'confirmed', 'delivery', 'test');
        $mkBooking('RFDEMO003', $customer2, 'KA05RF2003', now()->addDays(5)->setTime(9,0), now()->addDays(12)->setTime(9,0), 'pending', 'pickup', 'pay_at_store');
        $mkBooking('RFDEMO004', $customer, 'MH12RF1006', now()->subDays(10)->setTime(10,0), now()->subDays(8)->setTime(10,0), 'cancelled', 'pickup', 'test');
        $mkBooking('RFDEMO005', $customer2, 'KA05RF2001', now()->addDays(1)->setTime(11,0), now()->addDays(2)->setTime(11,0), 'confirmed', 'pickup', 'cash', 'walk_in');

        // ---- Phase 3 demo: trip lifecycle examples (idempotent by booking_code) ----
        $demoPhoto = function (Booking $b, string $phase) {
            foreach (TripPhoto::ANGLES as $angle) {
                $path = 'trip-photos/demo/'.$b->booking_code.'-'.$phase.'-'.$angle.'.svg';
                if (!Storage::disk('local')->exists($path)) {
                    $label = ucfirst($phase).' · '.ucfirst($angle);
                    Storage::disk('local')->put($path, '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">'
                        .'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#001233"/><stop offset=".6" stop-color="#0047ab"/><stop offset="1" stop-color="#2e86ff"/></linearGradient></defs>'
                        .'<rect width="800" height="600" fill="url(#g)"/><circle cx="400" cy="255" r="105" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="10"/>'
                        .'<text x="400" y="270" font-family="sans-serif" font-size="44" font-weight="bold" fill="#ffffff" text-anchor="middle">RideFlow</text>'
                        .'<text x="400" y="430" font-family="sans-serif" font-size="40" font-weight="bold" fill="#d9e8f8" text-anchor="middle">'.$label.'</text>'
                        .'<text x="400" y="480" font-family="sans-serif" font-size="24" fill="#7fb0e6" text-anchor="middle">'.$b->booking_code.' demo photo</text></svg>');
                }
                TripPhoto::updateOrCreate(['booking_id'=>$b->id,'phase'=>$phase,'angle'=>$angle], ['file_path'=>$path]);
            }
        };
        // Active trip (customer) — Honda Shine, returns tomorrow
        $active = $mkBooking('RFDEMO006', $customer, 'MH12RF1004', now()->subDay()->setTime(10,0), now()->addDay()->setTime(10,0), 'on_trip', 'pickup', 'test');
        if ($active) {
            $active->update(['trip_started_at'=>now()->subDay()->setTime(10,5),'start_odometer'=>12450,'start_fuel'=>'Full','trip_start_notes'=>'Helmet handed over.']);
            $demoPhoto($active, 'start');
            BookingExtension::updateOrCreate(['booking_id'=>$active->id,'status'=>'pending'],
                ['requested_by'=>$customer->id,'old_ends_at'=>$active->ends_at,'new_ends_at'=>$active->ends_at->copy()->addDay(),
                 'reason'=>'Family function in Lonavala, need one more day.','amount'=>999,'price_breakdown'=>'1 day','payment_status'=>'due']);
        }
        // Overdue trip (Priya) — Suzuki Access, return was 4 hours ago
        $overdue = $mkBooking('RFDEMO009', $customer2, 'KA05RF2001', now()->subDays(2)->setTime(9,0), now()->subHours(4), 'on_trip', 'pickup', 'cash', 'walk_in');
        if ($overdue) {
            $overdue->update(['trip_started_at'=>now()->subDays(2)->setTime(9,10),'start_odometer'=>7650,'start_fuel'=>'3/4']);
            $demoPhoto($overdue, 'start');
        }
        // Returned, awaiting condition check — KTM RC 390, 3 extra hours, one scratch noted
        $returned = $mkBooking('RFDEMO007', $customer2, 'KA05RF2004', now()->subDays(3)->setTime(10,0), now()->subHours(5), 'returned', 'pickup', 'test');
        if ($returned) {
            $returned->update(['trip_started_at'=>now()->subDays(3)->setTime(10,8),'trip_ended_at'=>now()->subHours(2),
                'start_odometer'=>11230,'end_odometer'=>11685,'start_fuel'=>'Full','end_fuel'=>'1/2',
                'extra_hours'=>3,'extra_hours_amount'=>897,'damage_amount'=>750]);
            $demoPhoto($returned, 'start'); $demoPhoto($returned, 'end');
            DamageItem::updateOrCreate(['booking_id'=>$returned->id,'description'=>'Scratch on right fairing'],
                ['angle'=>'right','amount'=>750,'is_accident'=>false]);
        }
        // Settled example — Meteor 350, deposit 8000 - 500 damage = 7500 refunded
        $settled = $mkBooking('RFDEMO008', $customer, 'KA05RF2005', now()->subDays(9)->setTime(10,0), now()->subDays(7)->setTime(10,0), 'settled', 'pickup', 'test');
        if ($settled) {
            $settled->update(['trip_started_at'=>now()->subDays(9)->setTime(10,6),'trip_ended_at'=>now()->subDays(7)->setTime(9,40),
                'start_odometer'=>13480,'end_odometer'=>13890,'start_fuel'=>'Full','end_fuel'=>'3/4',
                'damage_amount'=>500,'refund_amount'=>7500,'settled_at'=>now()->subDays(7)->setTime(12,0),
                'settlement_method'=>'test','settlement_reference'=>'TEST-DEMOSETTLE','payment_status'=>'partially_refunded',
                'amount_paid'=>round((float)$settled->total_amount - 7500, 2)]);
            $demoPhoto($settled, 'start'); $demoPhoto($settled, 'end');
            DamageItem::updateOrCreate(['booking_id'=>$settled->id,'description'=>'Broken mirror (left)'],
                ['angle'=>'left','amount'=>500,'is_accident'=>false]);
            $settled->payments()->updateOrCreate(['reference'=>'TEST-DEMOSETTLE'],
                ['amount'=>-7500,'method'=>'test','status'=>'refunded']);
        }

        // Pending booking with unverified documents — verify-then-confirm demo
        $rahul = User::updateOrCreate(['email'=>'rahul@rideflow.test'],
            ['name'=>'Rahul Verma','role'=>'customer','phone'=>'+91 98230 55555','city'=>'Pune','pincode'=>'411001','status'=>'active','password'=>$pw]);
        foreach ([['aadhaar','5555 6666 7777'],['driving_licence','MH12 20250055555']] as [$type,$number]) {
            $path = 'customer-documents/'.$rahul->id.'/'.$type.'-demo.txt';
            if (!Storage::disk('local')->exists($path)) Storage::disk('local')->put($path, 'Demo '.$type.' document for Rahul Verma (fictional).');
            CustomerDocument::updateOrCreate(['user_id'=>$rahul->id,'type'=>$type],
                ['number'=>$number,'file_path'=>$path,'status'=>'uploaded','rejection_reason'=>null,'verified_at'=>null]);
        }
        $mkBooking('RFDEMO010', $rahul, 'MH12RF1002', now()->addDays(3)->setTime(10,0), now()->addDays(5)->setTime(10,0), 'pending', 'pickup', 'test');
        // ---- Phase 4 demo: commission, delivery staff, earnings history, payouts, deliveries today ----
        $vendorA->update(['commission_percent'=>12]);
        $vendorB->update(['commission_percent'=>null]); // uses global 10%
        $staffPune = User::updateOrCreate(['email'=>'delivery@pune.rideflow.test'],
            ['name'=>'Ravi Delivery','role'=>'delivery_staff','vendor_id'=>$vendorA->id,'store_id'=>$pune->id,'phone'=>'+91 98220 11113','status'=>'active','password'=>$pw]);
        $staffBlr = User::updateOrCreate(['email'=>'delivery@blr.rideflow.test'],
            ['name'=>'Kiran Delivery','role'=>'delivery_staff','vendor_id'=>$vendorB->id,'store_id'=>$blr->id,'phone'=>'+91 98450 22225','status'=>'active','password'=>$pw]);
        // Earnings history: completed/settled trips over past 3 weeks (both vendors)
        $hist = [
            ['RFHIST001',$customer,'MH12RF1006',21,19,'completed','pickup','cash','walk_in',0],
            ['RFHIST002',$customer2,'MH12RF1005',18,17,'completed','delivery','upi','online',0],
            ['RFHIST003',$customer,'MH12RF1001',14,12,'settled','pickup','test','online',300],
            ['RFHIST004',$customer2,'KA05RF2005',20,18,'completed','pickup','cash','walk_in',0],
            ['RFHIST005',$customer,'KA05RF2003',13,11,'completed','delivery','test','online',0],
            ['RFHIST006',$customer2,'TS09RF3004',8,6,'settled','pickup','upi','online',500],
            ['RFHIST007',$customer,'MH12RF1002',6,5,'completed','delivery','cash','walk_in',0],
            ['RFHIST008',$customer2,'KA05RF2002',4,3,'completed','pickup','cash','walk_in',0],
        ];
        foreach ($hist as [$code,$cust,$reg,$d1,$d2,$status,$delivery,$pay,$source,$damage]) {
            $b = $mkBooking($code,$cust,$reg,now()->subDays($d1)->setTime(10,0),now()->subDays($d2)->setTime(10,0),$status,$delivery,$pay,$source);
            if ($b) $b->update(['trip_started_at'=>now()->subDays($d1)->setTime(10,10),'trip_ended_at'=>now()->subDays($d2)->setTime(9,50),
                'damage_amount'=>$damage,'refund_amount'=>$status==='settled' ? max(0,(float)$b->deposit_amount-$damage) : (float)$b->deposit_amount,
                'settled_at'=>now()->subDays($d2)->setTime(12,0),'settlement_method'=>$pay==='test'?'test':$pay,
                'payment_status'=>'partially_refunded']);
            if ($b && $delivery==='delivery') { DeliveryTask::syncForBooking($b->fresh());
                DeliveryTask::where('booking_id',$b->id)->update(['status'=>'delivered','charge_collected'=>true,'completed_at'=>now()->subDays($d1)->setTime(10,5)]);
                DeliveryTask::where('booking_id',$b->id)->where('kind','return_pickup')->update(['status'=>'collected','completed_at'=>now()->subDays($d2)->setTime(9,55)]);
            }
        }
        // Today's deliveries: one out for delivery (Pune), one scheduled (Bengaluru), one return pickup today
        $delToday = $mkBooking('RFDEL001',$customer,'MH12RF1003',now()->addHours(2),now()->addDays(2)->setTime(10,0),'confirmed','delivery','upi','online');
        if ($delToday) { $delToday->update(['delivery_address'=>'Flat 4B, Baner Road, Pune','delivery_pincode'=>'411045']);
            DeliveryTask::syncForBooking($delToday->fresh());
            DeliveryTask::where('booking_id',$delToday->id)->where('kind','delivery')
                ->update(['status'=>'out_for_delivery','assigned_to'=>$staffPune->id,'assigned_name'=>$staffPune->name,'charge_collected'=>true]);
        }
        $delBlr = $mkBooking('RFDEL002',$customer2,'KA05RF2006',now()->addHours(4),now()->addDays(1)->setTime(12,0),'confirmed','delivery','test','online');
        if ($delBlr) { $delBlr->update(['delivery_address'=>'12, 5th Cross, Indiranagar, Bengaluru','delivery_pincode'=>'560038']);
            DeliveryTask::syncForBooking($delBlr->fresh());
            DeliveryTask::where('booking_id',$delBlr->id)->where('kind','delivery')
                ->update(['assigned_to'=>$staffBlr->id,'assigned_name'=>$staffBlr->name]);
        }
        $retToday = $mkBooking('RFDEL003',$customer,'MH12RF1002',now()->subDays(2)->setTime(10,0),now()->addHours(3),'on_trip','delivery','cash','walk_in');
        if ($retToday) { $retToday->update(['delivery_address'=>'Flat 4B, Baner Road, Pune','delivery_pincode'=>'411045',
                'trip_started_at'=>now()->subDays(2)->setTime(10,5),'start_odometer'=>4210,'start_fuel'=>'Full']);
            DeliveryTask::syncForBooking($retToday->fresh());
            DeliveryTask::where('booking_id',$retToday->id)->where('kind','delivery')->update(['status'=>'delivered','charge_collected'=>true,'completed_at'=>now()->subDays(2)->setTime(10,5)]);
            DeliveryTask::where('booking_id',$retToday->id)->where('kind','return_pickup')
                ->update(['assigned_to'=>$staffPune->id,'assigned_name'=>$staffPune->name]);
        }
        // Walk-in created today for counter queue
        $mkBooking('RFWALK001',$customer2,'TS09RF3001',now()->addHours(1),now()->addDay()->setTime(11,0),'confirmed','pickup','cash','walk_in');
        $mkBooking('RFWALK002',$customer,'MH12RF1006',now()->addHours(3),now()->addDay()->setTime(12,0),'confirmed','pickup','upi','walk_in');
        // Payout ledger (below pending balances; idempotent by reference)
        VendorPayout::updateOrCreate(['reference'=>'UTR-DEMO-DECCAN-001'],
            ['vendor_id'=>$vendorA->id,'amount'=>4000,'method'=>'bank','notes'=>'Weekly payout (demo)','paid_at'=>now()->subDays(5)->toDateString()]);
        VendorPayout::updateOrCreate(['reference'=>'UTR-DEMO-SOUTHWHEEL-001'],
            ['vendor_id'=>$vendorB->id,'amount'=>3000,'method'=>'bank','notes'=>'Weekly payout (demo)','paid_at'=>now()->subDays(4)->toDateString()]);


        // ---- Phase 5 demo: GPS devices, locations, commands, alerts (simulator data) ----
        // Store geofence centres (real neighbourhood coordinates) + 25 km radius.
        $pune->update(['latitude'=>18.5362,'longitude'=>73.8939,'geofence_radius_km'=>25]);
        $blr->update(['latitude'=>12.9784,'longitude'=>77.6408,'geofence_radius_km'=>25]);
        $hyd->update(['latitude'=>17.4504,'longitude'=>78.3808,'geofence_radius_km'=>25]);

        $superadmin = User::where('email','superadmin@rideflow.test')->first();
        $vendorAUser = User::where('email','vendor@deccanrides.test')->first();
        $vendorBUser = User::where('email','vendor@southwheel.test')->first();
        $bikeByReg = fn($reg) => Bike::where('registration_number',$reg)->with('store')->first();
        $bookingByCode = fn($code) => Booking::where('booking_code',$code)->first();

        // Fresh simulated trails on every re-seed (demo data only, source=simulator).
        GpsLocation::where('source','simulator')->delete();
        $point = function (Bike $bike, float $lat, float $lng, float $speed, bool $ignition, $when, ?Booking $booking=null, int $battery=80) {
            GpsLocation::create(['bike_id'=>$bike->id,'booking_id'=>$booking?->id,'device_id'=>$bike->gps_device_id,
                'latitude'=>$lat,'longitude'=>$lng,'speed_kmh'=>$speed,'ignition'=>$ignition,
                'battery_percent'=>$battery,'source'=>'simulator','recorded_at'=>$when]);
        };

        // Active trip — Honda Shine riding Koregaon Park -> Baner (Pune), one overspeed stretch.
        $shine = $bikeByReg('MH12RF1004'); $activeTrip = $bookingByCode('RFDEMO006');
        $shineRoute = [
            [18.5362,73.8939,0,false,-180],[18.5385,73.8750,34,true,-160],[18.5430,73.8560,48,true,-140],
            [18.5485,73.8380,92,true,-120],[18.5530,73.8220,55,true,-100],[18.5565,73.8080,38,true,-80],
            [18.5580,73.7980,44,true,-60],[18.5590,73.7900,31,true,-40],[18.5592,73.7868,42,true,-3],
        ];
        foreach ($shineRoute as [$lat,$lng,$speed,$ign,$mins]) {
            $point($shine,$lat,$lng,$speed,$ign,now()->addMinutes($mins),$activeTrip,78);
        }
        // Overdue trip — Suzuki Access parked near Devanahalli, ~31 km from Indiranagar (outside 25 km geofence).
        $access = $bikeByReg('KA05RF2001'); $overdueTrip = $bookingByCode('RFDEMO009');
        $accessRoute = [
            [12.9784,77.6408,0,false,-300],[13.0200,77.6550,46,true,-260],[13.0750,77.6680,58,true,-220],
            [13.1350,77.6820,52,true,-180],[13.1900,77.6950,41,true,-140],[13.2300,77.7030,29,true,-100],
            [13.2475,77.7068,0,false,-6],
        ];
        foreach ($accessRoute as [$lat,$lng,$speed,$ign,$mins]) {
            $point($access,$lat,$lng,$speed,$ign,now()->addMinutes($mins),$overdueTrip,64);
        }
        // Return-pickup trip today — TVS Jupiter near Baner, moving slowly.
        $jupiter = $bikeByReg('MH12RF1002'); $retTrip = $bookingByCode('RFDEL003');
        foreach ([[18.5362,73.8939,0,false,-240],[18.5450,73.8500,39,true,-180],[18.5540,73.8180,33,true,-90],[18.5585,73.8070,18,true,-4]] as [$lat,$lng,$speed,$ign,$mins]) {
            $point($jupiter,$lat,$lng,$speed,$ign,now()->addMinutes($mins),$retTrip,71);
        }
        // Every other fitted bike: parked at its store (maintenance bikes report late = offline).
        foreach (Bike::whereNotNull('gps_device_id')->with('store')->get() as $bike) {
            if (in_array($bike->registration_number, ['MH12RF1004','KA05RF2001','MH12RF1002'], true)) continue;
            $centre = \App\Services\GpsService::storeCentre($bike->store);
            if (!$centre) continue;
            $offlineMins = $bike->registration_number === 'MH12RF1007' ? 190 : ($bike->registration_number === 'TS09RF3003' ? 320 : 2 + ($bike->id % 8));
            $point($bike, $centre[0] + (($bike->id % 5) - 2) * 0.0012, $centre[1] + (($bike->id % 7) - 3) * 0.0012,
                0, false, now()->subMinutes($offlineMins), null, 55 + (($bike->id * 9) % 45));
        }
        // Jawa 42 is immobilised in the workshop (demo of bike on/off).
        $jawa = $bikeByReg('TS09RF3003');
        $jawa->update(['is_immobilised'=>true,'immobilised_at'=>now()->subHours(5)]);
        Bike::where('registration_number','!=','TS09RF3003')->update(['is_immobilised'=>false,'immobilised_at'=>null]);

        // Command audit log examples (idempotent by bike+command+reason).
        $sim = 'Simulator (demo — no real provider connected)';
        foreach ([
            [$jawa,$vendorBUser,'immobilise','Workshop safety — bike under repair, prevent unauthorised start.','success',
                'Simulated device acknowledged the engine cut-off command. Connect a real GPS provider in Platform Settings to control physical bikes.',0,5],
            [$shine,$vendorAUser,'enable','Customer collected the bike for trip RFDEMO006.','success',
                'Simulated device acknowledged the engine enable command. Connect a real GPS provider in Platform Settings to control physical bikes.',0,26],
            [$access,$vendorBUser,'immobilise','Overdue trip RFDEMO009 — attempted remote stop.','blocked',
                'Refused by safety guard: bike is moving at 54 km/h. Immobilise is only allowed when stationary.',54,2],
        ] as [$bike,$actor,$command,$reason,$status,$response,$speed,$hoursAgo]) {
            GpsCommand::updateOrCreate(['bike_id'=>$bike->id,'command'=>$command,'reason'=>$reason],
                ['requested_by'=>$actor?->id,'status'=>$status,'provider'=>$sim,'provider_response'=>$response,
                 'speed_at_command'=>$speed,'created_at'=>now()->subHours($hoursAgo),'updated_at'=>now()->subHours($hoursAgo)]);
        }

        // Alerts (messages computed from the seeded coordinates so numbers reconcile).
        $accessDist = round(\App\Services\GpsService::distanceKm(12.9784,77.6408,13.2475,77.7068),1);
        $ola = $bikeByReg('MH12RF1007');
        foreach ([
            [$shine,'overspeed',"{$shine->name} ({$shine->registration_number}) is doing 92 km/h — above the 80 km/h limit.",18.5485,73.8380,$activeTrip,null,null],
            [$access,'geofence',"{$access->name} ({$access->registration_number}) is {$accessDist} km from {$blr->name} — outside its 25 km geofence.",13.2475,77.7068,$overdueTrip,null,null],
            [$access,'overdue',"Overdue trip RFDEMO009: {$access->name} ({$access->registration_number}) with Priya Nair was due back 4 hours ago. Last known location attached.",13.2475,77.7068,$overdueTrip,null,null],
            [$ola,'offline',"{$ola->name} ({$ola->registration_number}) GPS device {$ola->gps_device_id} is offline — last seen 3 hours ago.",18.5362,73.8939,null,null,null],
            [$jawa,'offline',"{$jawa->name} ({$jawa->registration_number}) GPS device {$jawa->gps_device_id} is offline — last seen 5 hours ago.",17.4504,78.3808,null,now()->subHours(4),$vendorBUser?->id],
        ] as [$bike,$type,$message,$lat,$lng,$booking,$ackAt,$ackBy]) {
            GpsAlert::updateOrCreate(['bike_id'=>$bike->id,'type'=>$type,'message'=>$message],
                ['store_id'=>$bike->store_id,'booking_id'=>$booking?->id,'latitude'=>$lat,'longitude'=>$lng,
                 'acknowledged_at'=>$ackAt,'acknowledged_by'=>$ackBy]);
        }

        // Bike status sync for demo trips
        Bike::where('registration_number','MH12RF1004')->update(['status'=>'on_trip']);
        Bike::where('registration_number','KA05RF2001')->update(['status'=>'on_trip']);
        Bike::where('registration_number','MH12RF1002')->update(['status'=>'on_trip']); // RFDEL003 return-pickup trip
        Bike::where('registration_number','KA05RF2004')->update(['status'=>'available']);
        // ---- Phase 6 demo: staggered booking created_at so newest-first
        // ordering is obvious on both ends, + audit-log examples for reports.
        $createdHoursAgo = [
            'RFWALK002' => 0.2, 'RFDEL002' => 0.6, 'RFDEL001' => 1.2, 'RFWALK001' => 2.5,
            'RFDEMO010' => 26, 'RFDEMO003' => 74, 'RFDEMO001' => 96, 'RFDEMO002' => 120,
            'RFDEMO005' => 144, 'RFDEMO006' => 50, 'RFDEL003' => 52, 'RFDEMO009' => 55,
            'RFDEMO007' => 80, 'RFDEMO008' => 220, 'RFDEMO004' => 240,
            'RFHIST008' => 100, 'RFHIST007' => 150, 'RFHIST006' => 200, 'RFHIST005' => 320,
            'RFHIST004' => 480, 'RFHIST003' => 340, 'RFHIST002' => 440, 'RFHIST001' => 510,
        ];
        foreach ($createdHoursAgo as $code => $hours) {
            $b = Booking::where('booking_code', $code)->first();
            if ($b) $b->forceFill(['created_at' => now()->subMinutes((int) round($hours * 60)),
                'updated_at' => now()->subMinutes((int) round($hours * 60))])->saveQuietly();
        }
        $auditSeed = [
            ['booking.created', 'Booking RFWALK002 created (walk_in) for Demo Customer — Royal Enfield Classic 350, pending verification.', $vendorAUser, 'RFWALK002', 0.2],
            ['payout.recorded', 'Payout of ₹4,000.00 recorded for Deccan Rides via bank by RideFlow Superadmin.', $superadmin, null, 120],
            ['document.verified', 'Aadhaar verified for Demo Customer (booking RFDEMO001) by Arjun Deccan.', $vendorAUser, 'RFDEMO001', 97],
            ['booking.confirmed', 'Booking RFDEMO001 confirmed by Arjun Deccan.', $vendorAUser, 'RFDEMO001', 96.5],
            ['settlement.approved', 'Settlement approved for RFDEMO008 via test: refund ₹7,500.00.', $vendorBUser, 'RFDEMO008', 168],
            ['bike.immobilise', 'Immobilise succeeded for Jawa 42 (TS09RF3003) by Meera South. Reason: Workshop safety — bike under repair.', $vendorBUser, null, 5],
        ];
        foreach ($auditSeed as [$action, $description, $actor, $code, $hours]) {
            $booking = $code ? $bookingByCode($code) : null;
            $log = \App\Models\AuditLog::firstOrNew(['action' => $action, 'description' => $description]);
            $log->forceFill([
                'user_id' => $actor?->id, 'subject_type' => $booking ? 'booking' : 'bike',
                'subject_id' => $booking?->id ?? $jawa->id, 'booking_id' => $booking?->id,
                'store_id' => $booking?->store_id ?? $jawa->store_id,
                'vendor_id' => $booking?->vendor_id ?? $vendorB->id,
                'created_at' => now()->subMinutes((int) round($hours * 60)),
                'updated_at' => now()->subMinutes((int) round($hours * 60)),
            ])->saveQuietly();
        }


        // ---- Phase 7 demo: servicing + spare parts (idempotent) ----
        // Parts are reset to opening stock, seeded job/sale movements are
        // rebuilt, so stock_qty always = opening - job use - counter sales.
        $workshop = app(\App\Services\WorkshopService::class);
        $mechanics = [];
        foreach ([['mechanic@pune.rideflow.test','Sandeep Mechanic',$pune],
                  ['mechanic@blr.rideflow.test','Vijay Mechanic',$blr],
                  ['mechanic@hyd.rideflow.test','Imran Mechanic',$hyd]] as [$email,$name,$store]) {
            $mechanics[$store->id] = User::updateOrCreate(['email'=>$email],
                ['name'=>$name,'role'=>'mechanic','vendor_id'=>$store->vendor_id,'store_id'=>$store->id,'status'=>'active','password'=>$pw]);
        }
        $packages = [];
        foreach ([
            [null,'General Service — Bike','Wash, oil check, chain lube & adjust, brake check, 21-point inspection.',999,90,'bike',1],
            [null,'Premium Service — Bike','General service + throttle body clean, spark plug check, coolant top-up, full wash & polish.',1799,150,'bike',2],
            [$pune,'General Service — Car','Engine oil check, brake inspection, AC filter clean, 30-point check, wash.',2499,180,'car',3],
            [$blr,'Brake Care — Bike','Brake pads inspection, disc clean, brake fluid top-up and road test.',599,60,'bike',4],
            [$hyd,'Complete Care — Car','Full service, wheel alignment check, AC service, interior vacuum & wash.',3999,240,'car',5],
            [null,'EV Health Check','Battery health report, motor & controller scan, brake and tyre check.',799,60,'both',6],
        ] as [$store,$name,$desc,$price,$mins,$vtype,$sort]) {
            $packages[$name] = \App\Models\ServicePackage::updateOrCreate(
                ['store_id'=>$store?->id,'name'=>$name],
                ['description'=>$desc,'price'=>$price,'duration_minutes'=>$mins,'vehicle_type'=>$vtype,'is_active'=>true,'sort_order'=>$sort]);
        }
        // [store, sku, name, brand, category, compatible, purchase, selling, gst, opening, threshold, unit]
        $partRows = [
            [$pune,'BRK-PAD-001','Brake Pads (Front)','Bosch','brakes','Activa, Jupiter, Access',320,499,18,6,5,'set'],
            [$pune,'OIL-10W30-1L','Engine Oil 10W-30 1L','Castrol','oils','Splendor, Shine, Pulsar',340,449,18,24,6,'bottle'],
            [$pune,'CHN-SPR-400','Chain Lube Spray 400ml','Motul','oils','All chain-drive bikes',260,399,18,4,5,'can'],
            [$pune,'AIR-FLT-002','Air Filter','Uno Minda','filters','Activa 6G, Dio',180,299,18,15,5,'pc'],
            [$pune,'SPK-PLG-003','Spark Plug','NGK','electrical','Splendor, Shine, Apache',120,199,18,30,8,'pc'],
            [$pune,'CLT-CBL-004','Clutch Cable','Uno Minda','body','Pulsar 150, Apache RTR',150,249,18,9,4,'pc'],
            [$pune,'BAT-12V-5AH','Battery 12V 5Ah','Exide','electrical','Activa, Jupiter, Access',1150,1499,28,7,3,'pc'],
            [$pune,'TYR-90-12','Tyre 90/90-12 Tubeless','MRF','tyres','Activa, Jupiter, Dio',1350,1799,28,5,2,'pc'],
            [$pune,'FUS-KIT-005','Fuse Kit (10 pc)','Bosch','electrical','Bikes & cars',60,120,18,40,10,'kit'],
            [$blr,'BRK-PAD-001','Brake Pads (Front)','Bosch','brakes','Access, Activa, Jupiter',320,499,18,12,5,'set'],
            [$blr,'OIL-20W50-1L','Engine Oil 20W-50 1L','Motul','oils','Classic 350, Meteor 350',420,549,18,18,6,'bottle'],
            [$blr,'CHN-KIT-006','Chain & Sprocket Kit','Rolon','engine','Pulsar 150, MT-15',1450,1899,18,6,3,'kit'],
            [$blr,'BRK-FLD-DOT4','Brake Fluid DOT4 250ml','Bosch','brakes','Bikes & cars',160,249,18,3,5,'bottle'],
            [$blr,'HDL-BLB-H4','Headlight Bulb H4','Philips','electrical','Most bikes & cars',140,229,18,22,6,'pc'],
            [$blr,'MIR-SET-007','Mirror Set (Pair)','Uno Minda','body','Universal bikes',210,349,18,10,4,'pair'],
            [$blr,'OIL-FLT-008','Oil Filter','Bosch','filters','Classic 350, Meteor 350',110,179,18,26,8,'pc'],
            [$blr,'TYR-140-17','Tyre 140/70-17 Tubeless','MRF','tyres','MT-15, Duke 200, Pulsar',2400,3199,28,4,2,'pc'],
            [$hyd,'BRK-PAD-001','Brake Pads (Front)','Bosch','brakes','Dio, Activa, Access',320,499,18,9,5,'set'],
            [$hyd,'OIL-5W30-35L','Engine Oil 5W-30 3.5L','Castrol','oils','Creta, Swift, i20',1650,2199,18,8,3,'can'],
            [$hyd,'OIL-FLT-CAR','Oil Filter (Car)','Bosch','filters','Creta, Swift, Baleno',220,349,18,14,5,'pc'],
            [$hyd,'AC-FLT-CAR','AC Cabin Filter','Bosch','filters','Creta, i20, Venue',380,599,18,2,4,'pc'],
            [$hyd,'WPR-BLD-22','Wiper Blade 22 inch','Bosch','body','Creta, Swift, i20',240,399,18,16,5,'pc'],
            [$hyd,'BAT-12V-35AH','Car Battery 12V 35Ah','Amaron','electrical','Swift, i20, Baleno',3400,4299,28,5,2,'pc'],
            [$hyd,'CLT-PLT-009','Clutch Plate Set','Valeo','engine','Apache RTR 160, Pulsar',780,1099,18,6,3,'set'],
            [$hyd,'COOL-1L','Coolant 1L','Castrol','oils','Bikes & cars',190,299,18,20,6,'bottle'],
        ];
        $parts = []; // "storeId|SKU" => model
        foreach ($partRows as [$store,$sku,$name,$brand,$cat,$compat,$buy,$sell,$gst,$opening,$threshold,$unit]) {
            $part = \App\Models\SparePart::updateOrCreate(['store_id'=>$store->id,'sku'=>$sku], [
                'name'=>$name,'brand'=>$brand,'category'=>$cat,'compatible_vehicles'=>$compat,
                'purchase_price'=>$buy,'selling_price'=>$sell,'gst_percent'=>$gst,
                'stock_qty'=>$opening,'low_stock_threshold'=>$threshold,'unit'=>$unit,'is_active'=>true,
                'description'=>$name.' by '.$brand.' — genuine-fit spare part for '.$compat.'. Sold and fitted support available at the store.']);
            // Generic category artwork until the vendor uploads a real photo.
            if (!$part->image_path) $part->update(['image_path'=>'/images/parts/'.($cat ?: 'other').'.svg']);
            $parts[$store->id.'|'.$sku] = $part;
            $mv = \App\Models\PartStockMovement::firstOrNew(
                ['spare_part_id'=>$part->id,'type'=>'purchase','reference'=>'DEMO-OPENING']);
            $mv->forceFill(['store_id'=>$store->id,'qty_change'=>$opening,'qty_after'=>$opening,'unit_cost'=>$buy,
                'supplier'=>'Demo Auto Parts Distributor','invoice_no'=>'DEMO-INV-'.$sku,
                'reason'=>'Opening stock (demo seed).',
                'created_at'=>now()->subDays(30),'updated_at'=>now()->subDays(30)])->saveQuietly();
        }
        // Rebuild seeded consumption movements from scratch (idempotent).
        \App\Models\PartStockMovement::where('reference','like','RFJOB900%')
            ->orWhere('reference','like','RFPS900%')
            ->orWhere('reference','like','RFPO900%')->delete();
        $partOf = fn($store,$sku) => $parts[$store->id.'|'.$sku];

        // Job cards: [code, store, customerUser|null, name, phone, source, vtype, reg, model,
        //             packageName|null, issue, scheduled, pickup, status, estimateStatus,
        //             labour[[desc,qty,price]], partLines[[sku,qty]], paid, payMethod,
        //             nextKm, nextDate, createdHoursAgo, bikeReg|null]
        $jobRows = [
            ['RFJOB90001',$pune,$customer,'Demo Customer','+91 90000 33333','online','bike','MH12AB1234','Honda Activa 6G',
             'General Service — Bike','Regular service due, pickup from home please.',now()->addDay()->setTime(10,0),'pickup','booked','pending',
             [['General Service — Bike (package)',1,999]],[],0,null,null,null,1,null],
            ['RFJOB90002',$pune,$customer,'Demo Customer','+91 90000 33333','online','bike','MH12AB1234','Honda Activa 6G',
             null,'Front brake noise and weak braking.',now()->setTime(11,0),'none','inspection','pending',
             [['Brake inspection & fitting labour',1,400]],[['BRK-PAD-001',1]],0,null,null,null,5,null],
            ['RFJOB90003',$pune,$customer,'Demo Customer','+91 90000 33333','walk_in','bike','MH12AB1234','Honda Activa 6G',
             'Premium Service — Bike','Premium service + engine oil change.',now()->subDay()->setTime(10,0),'drop','ready','approved',
             [['Premium Service — Bike (package)',1,1799]],[['OIL-10W30-1L',1],['AIR-FLT-002',1]],0,'pending',null,null,26,null],
            ['RFJOB90004',$pune,$customer,'Demo Customer','+91 90000 33333','online','bike','MH12AB1234','Honda Activa 6G',
             'General Service — Bike','General service.',now()->subDays(6)->setTime(10,0),'none','delivered','approved',
             [['General Service — Bike (package)',1,999]],[['SPK-PLG-003',1]],null,'upi',24800,now()->addDays(24)->toDateString(),150,null],
            ['RFJOB90005',$pune,null,'Suresh Patil','+91 98230 77777','walk_in','car','MH12CD5678','Hyundai Creta',
             'General Service — Car','Car general service, AC cooling weak.',now()->setTime(12,0),'none','in_progress','approved',
             [['General Service — Car (package)',1,2499],['AC gas top-up labour',1,800]],[['FUS-KIT-005',1]],1000,'upi',null,null,8,null],
            ['RFJOB90006',$blr,$customer2,'Priya Nair','+91 98470 44444','online','bike','KA05EF9012','Suzuki Access 125',
             'Brake Care — Bike','Brake care package.',now()->setTime(15,0),'pickup','received','pending',
             [['Brake Care — Bike (package)',1,599]],[],0,null,null,null,3,null],
            ['RFJOB90007',$pune,null,'RideFlow fleet (Deccan Rides — Koregaon Park)','+91 98220 11112','rental','bike','MH12RF1007','Ola S1 Pro',
             'EV Health Check','Fleet EV health check — range drop reported by last rider.',now()->setTime(9,0),'none','in_progress','approved',
             [['EV Health Check (package)',1,799],['BMS diagnostic labour',1,600]],[['FUS-KIT-005',1]],0,'pending',null,null,10,'MH12RF1007'],
            ['RFJOB90008',$blr,$customer2,'Priya Nair','+91 98470 44444','online','bike','KA05EF9012','Suzuki Access 125',
             'General Service — Bike','General service.',now()->subDays(3)->setTime(10,0),'none','delivered','approved',
             [['General Service — Bike (package)',1,999]],[['OIL-FLT-008',1]],null,'cash',18900,now()->addDays(57)->toDateString(),80,null],
            ['RFJOB90009',$hyd,null,'Anitha Rao','+91 98490 88888','walk_in','car','TS09GH3456','Hyundai Creta',
             'Complete Care — Car','Complete care + wiper change.',now()->subDay()->setTime(11,0),'both','quality_check','approved',
             [['Complete Care — Car (package)',1,3999]],[['WPR-BLD-22',2],['AC-FLT-CAR',1]],2000,'card',null,null,30,null],
            ['RFJOB90010',$hyd,null,'Kiran Reddy','+91 98490 99999','walk_in','bike','TS09JK7890','TVS Apache RTR 160',
             null,'Clutch slipping — estimate first.',now()->subDays(2)->setTime(10,0),'none','cancelled','rejected',
             [['Clutch inspection labour',1,500]],[['CLT-PLT-009',1]],0,null,null,null,52,null],
        ];
        foreach ($jobRows as [$code,$store,$custUser,$name,$phone,$source,$vtype,$reg,$model,$pkgName,$issue,
                              $scheduled,$pickup,$status,$estimate,$labour,$partLines,$paid,$payMethod,
                              $nextKm,$nextDate,$createdHours,$bikeReg]) {
            $bike = $bikeReg ? Bike::where('registration_number',$bikeReg)->first() : null;
            $job = \App\Models\ServiceJob::updateOrCreate(['job_code'=>$code], [
                'store_id'=>$store->id,'customer_id'=>$custUser?->id,'customer_name'=>$name,'customer_phone'=>$phone,
                'source'=>$source,'vehicle_type'=>$vtype,'vehicle_registration'=>$reg,'vehicle_model'=>$model,
                'bike_id'=>$bike?->id,'package_id'=>$pkgName ? $packages[$pkgName]->id : null,
                'issue_description'=>$issue,'scheduled_at'=>$scheduled,'pickup_drop'=>$pickup,
                'pickup_address'=>$pickup!=='none' ? ($custUser?->address ?? 'Customer address on file') : null,
                'status'=>$status,'mechanic_id'=>$mechanics[$store->id]->id,'mechanic_name'=>$mechanics[$store->id]->name,
                'odometer_in'=>$bike?->odometer ?? 21400,
                'estimate_status'=>$estimate,
                'estimate_approved_at'=>$estimate==='approved' ? now()->subHours($createdHours-1) : null,
                'estimate_approved_by'=>$estimate==='approved' ? ($source==='online' ? 'customer' : 'counter') : null,
                'needs_reapproval'=>false,'amount_paid'=>$paid ?? 0,'payment_method'=>$payMethod,
                'next_service_km'=>$nextKm,'next_service_date'=>$nextDate,
                'delivered_at'=>$status==='delivered' ? $scheduled->copy()->addHours(5) : null,
                'cancelled_at'=>$status==='cancelled' ? now()->subHours($createdHours-2) : null,
                'created_by'=>$custUser?->id,
            ]);
            $job->items()->delete(); $job->events()->delete();
            foreach ($labour as [$desc,$qty,$price]) {
                $job->items()->create(['kind'=>'labour','description'=>$desc,'qty'=>$qty,'unit_price'=>$price,
                    'gst_percent'=>18, ...\App\Services\WorkshopService::lineMath($qty,$price,18)]);
            }
            foreach ($partLines as [$sku,$qty]) {
                $part = $partOf($store,$sku);
                $deducted = $status !== 'cancelled';
                if ($deducted) {
                    $workshop->moveStock($part,-$qty,'job_use',['reference'=>$code,
                        'reason'=>"Used on job card {$code} ({$reg})"]);
                } else {
                    // Cancelled job: part was reserved, then returned — net zero.
                    $workshop->moveStock($part,-$qty,'job_use',['reference'=>$code,
                        'reason'=>"Reserved for job card {$code} ({$reg})"]);
                    $workshop->moveStock($part,$qty,'job_return',['reference'=>$code,
                        'reason'=>"Job card {$code} cancelled — part back to stock"]);
                }
                $job->items()->create(['kind'=>'part','spare_part_id'=>$part->id,'description'=>$part->name,
                    'sku_snapshot'=>$part->sku,'qty'=>$qty,'unit_price'=>$part->selling_price,
                    'gst_percent'=>$part->gst_percent,'stock_deducted'=>$deducted,
                    ...\App\Services\WorkshopService::lineMath($qty,(float)$part->selling_price,(float)$part->gst_percent)]);
            }
            $workshop->recalcJob($job->fresh());
            if ($paid === null) { // delivered demo jobs are paid in full
                $job->update(['amount_paid'=>$job->fresh()->grand_total]);
                $workshop->recalcJob($job->fresh());
            }
            $flow = ['booked','received','inspection','approved','in_progress','quality_check','ready','delivered'];
            $notes = ['booked'=>'Service booked.','received'=>'Vehicle received at the workshop.',
                'inspection'=>'Inspection done — estimate shared with the customer.',
                'approved'=>'Estimate approved.','in_progress'=>'Work started.',
                'quality_check'=>'Quality check in progress.','ready'=>'Ready for delivery.',
                'delivered'=>'Delivered to the customer.','cancelled'=>'Job cancelled — estimate not approved.'];
            $steps = $status==='cancelled' ? ['booked','received','inspection','cancelled']
                : array_slice($flow,0,array_search($status,$flow)+1);
            foreach ($steps as $i=>$step) {
                $ev = $workshop->event($job,$step,$notes[$step],$mechanics[$store->id]->id);
                $ev->forceFill(['created_at'=>now()->subHours(max(1,$createdHours-$i*2)),
                    'updated_at'=>now()->subHours(max(1,$createdHours-$i*2))])->saveQuietly();
            }
            $job->forceFill(['created_at'=>now()->subHours($createdHours),
                'updated_at'=>now()->subHours(max(1,$createdHours-2))])->saveQuietly();
            if ($bike) $workshop->syncRentalBike($job->fresh());
        }

        // Counter part sales: [code, store, name, phone, payMethod, lines[[sku,qty]], hoursAgo]
        foreach ([
            ['RFPS90001',$pune,'Nikhil Shah','+91 98220 66666','upi',[['OIL-10W30-1L',1],['CHN-SPR-400',1]],2],
            ['RFPS90002',$blr,'Divya Menon','+91 98450 77777','cash',[['BRK-PAD-001',1],['BRK-FLD-DOT4',1]],26],
            ['RFPS90003',$hyd,'Ramesh Gupta','+91 98490 66666','pending',[['COOL-1L',2]],50],
        ] as [$code,$store,$name,$phone,$payMethod,$lines,$hoursAgo]) {
            $sale = \App\Models\PartSale::updateOrCreate(['sale_code'=>$code], [
                'store_id'=>$store->id,'customer_name'=>$name,'customer_phone'=>$phone,
                'payment_method'=>$payMethod,'payment_status'=>$payMethod==='pending' ? 'pending' : 'paid',
                'sold_by'=>$mechanics[$store->id]->id]);
            $sale->items()->delete();
            $subtotal = 0; $gst = 0;
            foreach ($lines as [$sku,$qty]) {
                $part = $partOf($store,$sku);
                $math = \App\Services\WorkshopService::lineMath($qty,(float)$part->selling_price,(float)$part->gst_percent);
                $workshop->moveStock($part,-$qty,'sale',['reference'=>$code,
                    'reason'=>"Counter sale {$code} to {$name}"]);
                $sale->items()->create(['spare_part_id'=>$part->id,'name_snapshot'=>$part->name,
                    'sku_snapshot'=>$part->sku,'qty'=>$qty,'unit_price'=>$part->selling_price,
                    'gst_percent'=>$part->gst_percent, ...$math]);
                $subtotal += $math['line_subtotal']; $gst += $math['line_gst'];
            }
            $sale->forceFill(['subtotal'=>round($subtotal,2),'gst_total'=>round($gst,2),
                'total'=>round($subtotal+$gst,2),'created_at'=>now()->subHours($hoursAgo),
                'updated_at'=>now()->subHours($hoursAgo)])->saveQuietly();
        }


        // ---- Phase 11 demo: online parts-shop orders (idempotent) ----
        // [code, store, customer, fulfillment, status, payMethod, lines[[sku,qty]], hoursAgo, address]
        foreach ([
            ['RFPO90001',$pune,$customer,'pickup','placed','pay_at_store',[['AIR-FLT-002',1],['SPK-PLG-003',2]],1,null],
            ['RFPO90002',$blr,$customer2,'delivery','confirmed','test',[['OIL-FLT-008',1],['HDL-BLB-H4',2]],4,'Flat 9, 100 Feet Road, Indiranagar, Bengaluru 560038'],
            ['RFPO90003',$pune,$customer,'pickup','packed','test',[['OIL-10W30-1L',1]],9,null],
            ['RFPO90004',$hyd,$customer2,'delivery','out_for_delivery','pay_at_store',[['WPR-BLD-22',2],['COOL-1L',1]],20,'Plot 12, Hitech City, Hyderabad 500081'],
            ['RFPO90005',$pune,$customer,'delivery','delivered','test',[['BAT-12V-5AH',1]],72,'Flat 4B, Baner Road, Pune 411045'],
            ['RFPO90006',$blr,$customer2,'pickup','cancelled','test',[['MIR-SET-007',1]],96,null],
        ] as [$code,$store,$custUser,$fulfill,$status,$payMethod,$lines,$hoursAgo,$address]) {
            $order = \App\Models\PartOrder::updateOrCreate(['order_code'=>$code], [
                'store_id'=>$store->id,'customer_id'=>$custUser->id,'customer_name'=>$custUser->name,
                'customer_phone'=>$custUser->phone,'customer_email'=>$custUser->email,
                'fulfillment'=>$fulfill,'delivery_address'=>$address,
                'delivery_city'=>$fulfill==='delivery' ? $store->city : null,
                'delivery_pincode'=>$fulfill==='delivery' ? $custUser->pincode : null,
                'payment_method'=>$payMethod,
                'payment_status'=>$status==='cancelled' ? 'refunded' : ($payMethod==='test' || $status==='delivered' ? 'paid' : 'pending'),
                'payment_reference'=>$payMethod==='test' ? 'TEST-'.$code : null,
                'status'=>$status,'stock_deducted'=>$status!=='cancelled',
                'delivered_at'=>$status==='delivered' ? now()->subHours($hoursAgo-5) : null,
                'cancelled_at'=>$status==='cancelled' ? now()->subHours($hoursAgo-2) : null,
                'cancel_reason'=>$status==='cancelled' ? 'Ordered the wrong side mirror set.' : null,
            ]);
            $order->items()->delete(); $order->events()->delete();
            $subtotal = 0; $gst = 0;
            foreach ($lines as [$sku,$qty]) {
                $part = $partOf($store,$sku);
                $math = \App\Services\WorkshopService::lineMath($qty,(float)$part->selling_price,(float)$part->gst_percent);
                $workshop->moveStock($part,-$qty,'shop_sale',['reference'=>$code,
                    'reason'=>"Online parts order {$code} by {$custUser->name}"]);
                if ($status==='cancelled') {
                    $workshop->moveStock($part,$qty,'shop_return',['reference'=>$code,
                        'reason'=>"Parts order {$code} cancelled — back to stock"]);
                }
                $order->items()->create(['spare_part_id'=>$part->id,'name_snapshot'=>$part->name,
                    'sku_snapshot'=>$part->sku,'brand_snapshot'=>$part->brand,'image_snapshot'=>$part->image_path,
                    'qty'=>$qty,'unit_price'=>$part->selling_price,'gst_percent'=>$part->gst_percent, ...$math]);
                $subtotal += $math['line_subtotal']; $gst += $math['line_gst'];
            }
            $itemsTotal = round($subtotal+$gst,2);
            $delivery = \App\Services\PartsShopService::deliveryCharge($fulfill,$itemsTotal);
            $order->forceFill(['subtotal'=>round($subtotal,2),'gst_total'=>round($gst,2),
                'delivery_charge'=>$delivery,'total'=>round($itemsTotal+$delivery,2),
                'created_at'=>now()->subHours($hoursAgo),'updated_at'=>now()->subHours(max(1,$hoursAgo-1))])->saveQuietly();
            $flow = $fulfill==='delivery'
                ? ['placed','confirmed','packed','out_for_delivery','delivered']
                : ['placed','confirmed','packed','ready_for_pickup','delivered'];
            $steps = $status==='cancelled' ? ['placed','cancelled']
                : array_slice($flow,0,array_search($status,$flow)+1);
            foreach ($steps as $i=>$step) {
                $ev = $order->events()->create(['status'=>$step,
                    'note'=>ucwords(str_replace('_',' ',$step)).' (demo order).']);
                $ev->forceFill(['created_at'=>now()->subHours(max(1,$hoursAgo-$i)),
                    'updated_at'=>now()->subHours(max(1,$hoursAgo-$i))])->saveQuietly();
            }
        }

        // ---- Phase 8 demo: car bookings (mixed with bike bookings, newest first) ----
        // Confirmed Creta with driver + delivery (Demo Customer) — driver 2 days, 600 km included.
        $carConfirmed = $mkBooking('RFCAR001', $customer, 'MH12CR1002', now()->addDays(2)->setTime(9,0), now()->addDays(4)->setTime(9,0), 'confirmed', 'delivery', 'test', 'online', 'with_driver');
        if ($carConfirmed) {
            $carConfirmed->update(['delivery_address'=>'Flat 4B, Baner Road, Pune','delivery_pincode'=>'411045']);
            DeliveryTask::syncForBooking($carConfirmed->fresh());
            $carConfirmed->forceFill(['created_at'=>now()->subHours(3),'updated_at'=>now()->subHours(3)])->saveQuietly();
        }
        // Pending Seltos self-drive (Priya) — documents verified, awaiting store confirmation.
        $carPending = $mkBooking('RFCAR002', $customer2, 'KA05CR2003', now()->addDays(3)->setTime(10,0), now()->addDays(5)->setTime(10,0), 'pending', 'pickup', 'pay_at_store');
        if ($carPending) $carPending->forceFill(['created_at'=>now()->subHours(30),'updated_at'=>now()->subHours(30)])->saveQuietly();
        // Returned Innova awaiting settlement — 780 km driven vs 600 included = 180 extra km x ₹14.
        $carReturned = $mkBooking('RFCAR003', $customer, 'MH12CR1003', now()->subDays(3)->setTime(9,0), now()->subDays(1)->setTime(9,0), 'returned', 'pickup', 'test', 'online', 'with_driver');
        if ($carReturned) {
            $carReturned->update(['trip_started_at'=>now()->subDays(3)->setTime(9,10),'trip_ended_at'=>now()->subDays(1)->setTime(8,45),
                'start_odometer'=>45200,'end_odometer'=>45980,'start_fuel'=>'Full','end_fuel'=>'1/2',
                'driven_km'=>780,'extra_km'=>180,'extra_km_amount'=>2520]);
            $demoPhoto($carReturned, 'start'); $demoPhoto($carReturned, 'end');
            $carReturned->forceFill(['created_at'=>now()->subDays(4),'updated_at'=>now()->subDays(1)])->saveQuietly();
        }
        // Settled Ertiga CNG (Priya) — within km limit, full deposit refunded.
        $carSettled = $mkBooking('RFCAR004', $customer2, 'KA05CR2004', now()->subDays(8)->setTime(10,0), now()->subDays(6)->setTime(10,0), 'settled', 'pickup', 'upi', 'walk_in');
        if ($carSettled) {
            $carSettled->update(['trip_started_at'=>now()->subDays(8)->setTime(10,5),'trip_ended_at'=>now()->subDays(6)->setTime(9,50),
                'start_odometer'=>28740,'end_odometer'=>29210,'start_fuel'=>'Full','end_fuel'=>'3/4',
                'driven_km'=>470,'extra_km'=>0,'extra_km_amount'=>0,
                'refund_amount'=>(float)$carSettled->deposit_amount,'settled_at'=>now()->subDays(6)->setTime(12,0),
                'settlement_method'=>'upi','settlement_reference'=>'UPI-DEMOCARSETTLE','payment_status'=>'partially_refunded',
                'amount_paid'=>round((float)$carSettled->total_amount - (float)$carSettled->deposit_amount, 2)]);
            $demoPhoto($carSettled, 'start'); $demoPhoto($carSettled, 'end');
            $carSettled->payments()->updateOrCreate(['reference'=>'UPI-DEMOCARSETTLE'],
                ['amount'=>-(float)$carSettled->deposit_amount,'method'=>'upi','status'=>'refunded']);
            $carSettled->forceFill(['created_at'=>now()->subDays(9),'updated_at'=>now()->subDays(6)])->saveQuietly();
        }
        // Walk-in Baleno confirmed at the Hyderabad counter today.
        $carWalkIn = $mkBooking('RFCAR005', $customer2, 'TS09CR3001', now()->addHours(5), now()->addDay()->setTime(12,0), 'confirmed', 'pickup', 'cash', 'walk_in');
        if ($carWalkIn) $carWalkIn->forceFill(['created_at'=>now()->subHours(6),'updated_at'=>now()->subHours(6)])->saveQuietly();

        // ---- Phase 9 demo: buy/sell marketplace (OLX-style) ----
        $sellerPune = User::updateOrCreate(['email'=>'seller.pune@rideflow.test'],
            ['name'=>'Sandeep Patil','role'=>'customer','phone'=>'+91 98220 55555','city'=>'Pune','pincode'=>'411038','status'=>'active','password'=>$pw]);
        $sellerBlr = User::updateOrCreate(['email'=>'seller.blr@rideflow.test'],
            ['name'=>'Ananya Rao','role'=>'customer','phone'=>'+91 98860 66666','city'=>'Bengaluru','pincode'=>'560095','status'=>'active','password'=>$pw]);
        $saleListings = [
            // seller, type, brand, model, variant, year, km, fuel, trans, owners, price, city, area, photo, status, featured
            [$sellerPune,'bike','Royal Enfield','Classic 350','Halcyon Green',2022,12400,'petrol','manual',1,165000,'Pune','Kothrud','images/bikes/cruiser.jpg','live',true],
            [$sellerPune,'bike','Honda','Activa 6G','DLX',2021,18900,'petrol','automatic',1,68000,'Pune','Baner','images/bikes/scooter.jpg','live',false],
            [$customer,'bike','Bajaj','Pulsar N160','Dual ABS',2023,8200,'petrol','manual',1,118000,'Pune','Hinjewadi','images/bikes/sports.jpg','live',false],
            [$sellerBlr,'bike','TVS','Apache RTR 200','4V',2020,26400,'petrol','manual',2,92000,'Bengaluru','Koramangala','images/bikes/commuter.jpg','live',false],
            [$sellerBlr,'bike','Ola','S1 Pro','Gen 2',2023,6100,'electric','automatic',1,105000,'Bengaluru','HSR Layout','images/bikes/electric.jpg','live',true],
            [$customer2,'bike','Hero','Splendor Plus','XTEC',2019,34100,'petrol','manual',2,52000,'Bengaluru','Indiranagar','images/bikes/default.jpg','pending_approval',false],
            [$sellerPune,'car','Hyundai','Creta','SX(O) IVT',2021,38200,'petrol','automatic',1,1299000,'Pune','Aundh','images/cars/creta.jpg','live',true],
            [$sellerBlr,'car','Maruti Suzuki','Swift','ZXi Plus AMT',2022,21500,'petrol','automatic',1,745000,'Bengaluru','Whitefield','images/cars/swift.jpg','live',false],
            [$customer,'car','Toyota','Innova Crysta','2.4 ZX 7STR',2019,78400,'diesel','manual',1,1699000,'Pune','Wakad','images/cars/innova.jpg','live',false],
            [$sellerBlr,'car','Tata','Nexon EV','Max XZ+ Lux',2022,19800,'electric','automatic',1,1149000,'Bengaluru','Electronic City','images/cars/nexon-ev.jpg','live',false],
            [$sellerPune,'car','Honda','City','ZX CVT',2018,56200,'petrol','automatic',2,685000,'Pune','Kharadi','images/cars/sedan.jpg','expired',false],
            [$sellerBlr,'bike','Yamaha','MT-15','V2',2022,14300,'petrol','manual',1,138000,'Bengaluru','JP Nagar','images/bikes/sports.jpg','sold',false],
        ];
        $seededListings = [];
        foreach ($saleListings as $i => [$seller,$type,$brand,$model,$variant,$year,$km,$fuel,$trans,$owners,$price,$city,$area,$photo,$status,$featured]) {
            $listing = \App\Models\SaleListing::updateOrCreate(
                ['seller_id'=>$seller->id,'brand'=>$brand,'model'=>$model,'year'=>$year],
                ['vehicle_type'=>$type,'variant'=>$variant,'km_driven'=>$km,'fuel'=>$fuel,'transmission'=>$trans,
                 'owners_count'=>$owners,'registration_city'=>$city,'registration_state'=>$city==='Pune'?'Maharashtra':'Karnataka',
                 'insurance_valid_until'=>now()->addMonths(8)->toDateString(),'expected_price'=>$price,'negotiable'=>true,
                 'description'=>'Well maintained, single-hand driven, full service history at authorised centre. '
                     .($type==='bike'?'New tyres, chain-sprocket recently changed.':'Non-accidental, all papers clear, ready for transfer.')
                     .' Genuine buyers only please — make an offer or chat here.',
                 'city'=>$city,'area'=>$area,'contact_preference'=>'both','status'=>$status,'featured'=>$featured,
                 'views_count'=>120 + $i*37,
                 'published_at'=>$status==='live'||$status==='sold' ? now()->subDays(6-$i%5) : null,
                 'expires_at'=>$status==='live' ? now()->addDays(24) : ($status==='expired' ? now()->subDays(2) : null),
                 'sold_at'=>$status==='sold' ? now()->subDays(3) : null,
                 'featured_fee_amount'=>$featured?499:0,'featured_fee_status'=>$featured?'paid':'free']);
            $listing->photos()->updateOrCreate(['path'=>$photo], ['sort_order'=>0]);
            $listing->forceFill(['created_at'=>now()->subDays(6)->addHours($i*3),'updated_at'=>now()->subHours($i)])->saveQuietly();
            $seededListings[] = $listing;
        }
        // Open negotiation: Demo Customer offered on the Classic 350, seller countered.
        $classic = $seededListings[0];
        $offer1 = \App\Models\SaleOffer::firstOrCreate(
            ['sale_listing_id'=>$classic->id,'buyer_id'=>$customer->id,'amount'=>150000],
            ['message'=>'Serious buyer, can close this weekend.','status'=>'countered',
             'counter_amount'=>158000,'counter_message'=>'158k is my best — bike is in top condition.',
             'expires_at'=>now()->addDays(2),'responded_at'=>now()->subHours(5)]);
        if ($offer1->wasRecentlyCreated) {
            $offer1->events()->create(['actor_id'=>$customer->id,'type'=>'offer','amount'=>150000,'message'=>'Serious buyer, can close this weekend.']);
            $offer1->events()->create(['actor_id'=>$sellerPune->id,'type'=>'counter','amount'=>158000,'message'=>'158k is my best — bike is in top condition.']);
            $conv = \App\Models\Conversation::firstOrCreate(
                ['sale_listing_id'=>$classic->id,'buyer_id'=>$customer->id], ['seller_id'=>$sellerPune->id]);
            $conv->messages()->create(['sender_id'=>$customer->id,'type'=>'text','body'=>'Hi, is the Classic still available? Any major work done?']);
            $conv->messages()->create(['sender_id'=>$sellerPune->id,'type'=>'text','body'=>'Yes available. Full service history, no accidents. Come see it in Kothrud.']);
            $conv->messages()->create(['sender_id'=>$customer->id,'type'=>'offer','amount'=>150000,'sale_offer_id'=>$offer1->id,'body'=>'Offered ₹1,50,000 — serious buyer, can close this weekend.']);
            $conv->messages()->create(['sender_id'=>$sellerPune->id,'type'=>'offer','amount'=>158000,'sale_offer_id'=>$offer1->id,'body'=>'Counter offer ₹1,58,000 — bike is in top condition.']);
            $conv->update(['last_message_at'=>now()->subHours(5)]);
        }
        // Pending offer: Priya on the Creta.
        $creta = $seededListings[6];
        $offer2 = \App\Models\SaleOffer::firstOrCreate(
            ['sale_listing_id'=>$creta->id,'buyer_id'=>$customer2->id,'amount'=>1225000],
            ['message'=>'Looking for a family SUV, can pay token tomorrow.','status'=>'pending','expires_at'=>now()->addDays(3)]);
        if ($offer2->wasRecentlyCreated) {
            $offer2->events()->create(['actor_id'=>$customer2->id,'type'=>'offer','amount'=>1225000,'message'=>'Looking for a family SUV, can pay token tomorrow.']);
        }
        // Completed deal: MT-15 sold to Rahul at ₹1,32,000 with reviews both ways.
        $mt15 = $seededListings[11];
        $dealOffer = \App\Models\SaleOffer::firstOrCreate(
            ['sale_listing_id'=>$mt15->id,'buyer_id'=>$rahul->id,'amount'=>132000],
            ['message'=>'Final offer, will transfer RC this week.','status'=>'accepted',
             'expires_at'=>now()->subDays(2),'responded_at'=>now()->subDays(4)]);
        if ($dealOffer->wasRecentlyCreated) {
            $dealOffer->events()->create(['actor_id'=>$rahul->id,'type'=>'offer','amount'=>132000,'message'=>'Final offer, will transfer RC this week.']);
            $dealOffer->events()->create(['actor_id'=>$sellerBlr->id,'type'=>'accept','amount'=>132000]);
        }
        $deal = \App\Models\SaleDeal::firstOrCreate(['sale_offer_id'=>$dealOffer->id],
            ['sale_listing_id'=>$mt15->id,'buyer_id'=>$rahul->id,'seller_id'=>$sellerBlr->id,
             'final_price'=>132000,'status'=>'completed','meeting_at'=>now()->subDays(3)->setTime(11,0),
             'meeting_location'=>'JP Nagar Metro Station, Bengaluru','token_amount'=>10000,
             'buyer_confirmed_at'=>now()->subDays(3),'seller_confirmed_at'=>now()->subDays(3),
             'completed_at'=>now()->subDays(3)]);
        \App\Models\SaleReview::updateOrCreate(['sale_deal_id'=>$deal->id,'reviewer_id'=>$rahul->id],
            ['reviewee_id'=>$sellerBlr->id,'rating'=>5,'comment'=>'Smooth deal, bike exactly as described.']);
        \App\Models\SaleReview::updateOrCreate(['sale_deal_id'=>$deal->id,'reviewer_id'=>$sellerBlr->id],
            ['reviewee_id'=>$rahul->id,'rating'=>5,'comment'=>'Genuine buyer, payment and transfer done on time.']);
        // Favourites + one open report for moderation demo.
        foreach ([[$customer,$seededListings[4]],[$customer,$seededListings[6]],[$customer2,$seededListings[0]]] as [$fan,$favListing]) {
            \App\Models\SaleFavourite::firstOrCreate(['user_id'=>$fan->id,'sale_listing_id'=>$favListing->id]);
        }
        \App\Models\SaleReport::firstOrCreate(
            ['sale_listing_id'=>$seededListings[3]->id,'reporter_id'=>$customer->id,'reason'=>'wrong_price'],
            ['details'=>'Price in description differs from listing price.','status'=>'open']);

    }
}
