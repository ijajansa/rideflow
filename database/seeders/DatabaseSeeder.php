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
                ['name'=>$name,'description'=>$desc,'hourly_price'=>$h,'daily_price'=>$d,'weekly_price'=>$w,'deposit_amount'=>$dep,'is_active'=>true,'sort_order'=>$i+1]);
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

        // ---- Phase 2 demo: documents + bookings (idempotent by booking_code) ----
        foreach ([[$customer,'aadhaar','1234 5678 9012'],[$customer,'driving_licence','MH12 20240012345'],
                  [$customer2,'aadhaar','9876 5432 1098'],[$customer2,'driving_licence','KA05 20230098765']] as [$u,$type,$number]) {
            $path = 'customer-documents/'.$u->id.'/'.$type.'-demo.txt';
            if (!Storage::disk('local')->exists($path)) Storage::disk('local')->put($path, 'Demo '.$type.' document for '.$u->name.' (fictional).');
            CustomerDocument::updateOrCreate(['user_id'=>$u->id,'type'=>$type],
                ['number'=>$number,'file_path'=>$path,'status'=>'verified','verified_at'=>now()]);
        }
        $pricing = app(\App\Services\PricingService::class);
        $mkBooking = function (string $code, User $cust, string $reg, $start, $end, string $status, string $delivery, string $payMethod, string $source='online') use ($pricing) {
            $bike = Bike::where('registration_number',$reg)->with(['store','category'])->first();
            if (!$bike) return null;
            $hours = max(1, (int) ceil($start->diffInMinutes($end)/60));
            $q = $pricing->quote($bike->category, $hours);
            $deliveryCharge = $delivery === 'delivery' ? (float) $bike->store->delivery_charge : 0;
            $total = round($q['rent'] + $q['deposit'] + $deliveryCharge, 2);
            $paid = $payMethod === 'pay_at_store' ? 0 : $total;
            return Booking::updateOrCreate(['booking_code'=>$code], [
                'customer_id'=>$cust->id,'bike_id'=>$bike->id,'store_id'=>$bike->store_id,'vendor_id'=>$bike->store->vendor_id,
                'source'=>$source,'status'=>$status,'starts_at'=>$start,'ends_at'=>$end,'duration_hours'=>$hours,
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

    }
}
