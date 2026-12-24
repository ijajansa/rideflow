export interface User { id:number; name:string; email:string; phone?:string|null; role:string; vendor_id?:number|null; store_id?:number|null; status:string; vendor_name?:string|null; store_name?:string|null }
export interface Category { id:number; name:string; slug:string; description?:string|null; hourly_price:string; daily_price:string; weekly_price:string; deposit_amount:string; is_active:boolean; sort_order:number; bikes_count?:number }
export interface Store { id:number; vendor_id:number; name:string; city:string; address?:string|null; phone?:string|null; email?:string|null; delivery_charge:string; is_active:boolean; latitude?:number|null; longitude?:number|null; geofence_radius_km?:number; bikes_count?:number; vendor?:{id:number;name:string} }
export interface Bike { id:number; store_id:number; category_id:number; name:string; model?:string|null; registration_number:string; year?:number|null; fuel:string; transmission:string; cc?:number|null; image_path?:string|null; image_url:string; odometer:number; insurance_expiry?:string|null; puc_expiry?:string|null; rc_expiry?:string|null; compliance?:Compliance; status:string; gps_device_id?:string|null; is_immobilised?:boolean; immobilised_at?:string|null; description?:string|null; store?:Store & {vendor?:{id:number;name:string}}; category?:Category }
export interface Paginator<T> { data:T[]; current_page:number; last_page:number; per_page:number; total:number; from:number|null; to:number|null; links:{url:string|null;label:string;active:boolean}[]; prev_page_url:string|null; next_page_url:string|null }
export interface BookingSuccess { booking_id:number; booking_code:string; bike:string; store:string; city:string; starts_at:string; ends_at:string; delivery_type:string; total:number; status:string; documents_verified:boolean }
export interface SharedProps { auth:{user:User|null}; settings:Record<string,string>; flash:{success?:string|null;error?:string|null}; bookingSuccess?:BookingSuccess|null; vapidPublicKey?:string|null; [key:string]:unknown }
export interface ComplianceItem { status: 'valid'|'expiring'|'expired'|'unknown'; expiry: string|null }
export interface Compliance { puc: ComplianceItem; insurance: ComplianceItem; rc: ComplianceItem }
export interface Booking {
    id:number; booking_code:string; customer_id:number; bike_id:number; store_id:number; vendor_id:number;
    source:string; status:string; starts_at:string; ends_at:string; duration_hours:number;
    price_breakdown?:string|null; rent_amount:string; deposit_amount:string; delivery_type:string;
    delivery_charge:string; delivery_address?:string|null; delivery_pincode?:string|null;
    total_amount:string; amount_paid:string; payment_status:string; payment_method?:string|null;
    payment_reference?:string|null; notes?:string|null; cancelled_at?:string|null;
    cancellation_charge:string; refund_amount:string; created_at:string;
    bike?: Bike; store?: Store; customer?: User & { documents?: CustomerDocument[] };
    payments?: { id:number; amount:string; method:string; status:string; reference?:string|null; created_at:string }[];
    vendor?: { id:number; name:string };
    trip_started_at?: string|null; trip_ended_at?: string|null;
    start_odometer?: number|null; end_odometer?: number|null;
    start_fuel?: string|null; end_fuel?: string|null;
    trip_start_notes?: string|null; trip_end_notes?: string|null;
    extra_hours?: number; extra_hours_amount?: string; damage_amount?: string;
    accident_flag?: boolean; early_return_minutes?: number; early_return_refund?: string;
    extra_payable_amount?: string; settled_at?: string|null;
    settlement_method?: string|null; settlement_reference?: string|null;
    is_overdue?: boolean; overdue_preview?: OverduePreview|null;
    trip_photos?: TripPhoto[]; damage_items?: DamageItem[]; extensions?: BookingExtension[]; delivery_tasks?: DeliveryTask[];
}
export interface TripPhoto { id:number; booking_id:number; phase:'start'|'end'; angle:'front'|'back'|'left'|'right'; url:string; created_at:string }
export interface DamageItem { id:number; booking_id:number; angle?:string|null; description:string; amount:string; is_accident:boolean }
export interface BookingExtension { id:number; booking_id:number; old_ends_at:string; new_ends_at:string; reason?:string|null; status:string; amount:string; price_breakdown?:string|null; payment_status:string; payment_method?:string|null; decided_at?:string|null; requester?:{id:number;name:string}|null }
export interface Settlement { deposit:number; extra_hours:number; extra_hours_amount:number; damage_amount:number; accident_flag:boolean; early_return_refund:number; refund_amount:number; extra_payable:number }
export interface OverduePreview { late_minutes:number; grace_minutes:number; extra_hours:number; hourly_rate:number; extra_amount:number; early_minutes:number; early_refund:number }
export interface CustomerDocument {
    id:number; user_id:number; type:string; number?:string|null; masked_number?:string|null;
    has_file:boolean; status:string; rejection_reason?:string|null; verified_at?:string|null; created_at:string;
}
export interface Quote { weeks:number; days:number; hours:number; rent:number; deposit:number; delivery_charge:number; total:number; breakdown:string; duration_hours:number }

export interface DeliveryTask { id:number; booking_id:number; vendor_id:number; store_id:number; kind:'delivery'|'return_pickup'; status:string; status_label:string; assigned_to?:number|null; assigned_name?:string|null; scheduled_at:string; completed_at?:string|null; address?:string|null; pincode?:string|null; charge:string; charge_collected:boolean; notes?:string|null; map_url?:string|null; booking?: Booking & { customer?: User }; store?: Store; assignee?: {id:number;name:string}|null }
export interface EarningsSummary { bookings:number; rental_income:number; delivery_income:number; extra_hours_income:number; damage_deductions:number; early_return_refunds:number; refunds_paid:number; gross:number; commission_percent:number|null; commission:number|null; vendor_net:number|null }
export interface PayoutInfo { all_time_gross:number; all_time_commission:number; all_time_net:number; payouts_paid:number; pending_balance:number }
export interface VendorPayout { id:number; vendor_id:number; amount:string; method:string; reference?:string|null; notes?:string|null; paid_at:string; vendor?:{id:number;name:string} }

export interface GpsPoint { id?: number; latitude: number; longitude: number; speed_kmh: number; ignition?: boolean; battery_percent?: number|null; source?: string; recorded_at: string; last_seen?: string; map_url?: string }
export interface FleetBike {
    id: number; name: string; registration_number: string; status: string; state: string;
    category?: string|null; image_url: string; gps_device_id?: string|null; is_immobilised: boolean;
    store?: { id: number; name: string; city: string; latitude?: number|null; longitude?: number|null; geofence_radius_km?: number }|null;
    location?: (GpsPoint & { last_seen: string; map_url: string })|null;
    booking?: { id: number; booking_code: string; customer?: string|null; ends_at: string; is_overdue: boolean }|null;
}
export interface GpsCommandRow { id: number; bike_id: number; command: string; reason: string; status: string; provider?: string|null; provider_response?: string|null; speed_at_command?: number|null; created_at: string; requester?: { id: number; name: string; role: string }|null }
export interface GpsAlertRow { id: number; bike_id: number; store_id?: number|null; booking_id?: number|null; type: string; message: string; latitude?: number|null; longitude?: number|null; map_url?: string|null; acknowledged_at?: string|null; created_at: string; bike?: { id: number; name: string; registration_number: string }; store?: { id: number; name: string; city: string }|null; acknowledger?: { id: number; name: string }|null }
