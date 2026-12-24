export interface User { id:number; name:string; email:string; phone?:string|null; role:string; vendor_id?:number|null; store_id?:number|null; status:string; vendor_name?:string|null; store_name?:string|null }
export interface Category { id:number; name:string; slug:string; vehicle_type?:'bike'|'car'; description?:string|null; hourly_price:string; daily_price:string; weekly_price:string; deposit_amount:string; km_per_day?:number|null; extra_km_charge?:string; driver_available?:boolean; driver_charge_per_day?:string; is_active:boolean; sort_order:number; bikes_count?:number }
export interface RentalTerms { km_per_day:number|null; extra_km_charge:number; driver_available:boolean; driver_charge_per_day:number }
export interface Store { id:number; vendor_id:number; name:string; city:string; address?:string|null; phone?:string|null; email?:string|null; delivery_charge:string; is_active:boolean; latitude?:number|null; longitude?:number|null; geofence_radius_km?:number; bikes_count?:number; vendor?:{id:number;name:string} }
export interface Bike { id:number; store_id:number; category_id:number; vehicle_type?:'bike'|'car'; seats?:number|null; ac?:boolean; luggage_bags?:number|null; doors?:number|null; km_per_day?:number|null; extra_km_charge?:string|null; driver_available?:boolean|null; driver_charge_per_day?:string|null; fastag_note?:string|null; rental_terms?:RentalTerms; name:string; model?:string|null; registration_number:string; year?:number|null; fuel:string; transmission:string; cc?:number|null; image_path?:string|null; image_url:string; odometer:number; insurance_expiry?:string|null; puc_expiry?:string|null; rc_expiry?:string|null; compliance?:Compliance; status:string; gps_device_id?:string|null; is_immobilised?:boolean; immobilised_at?:string|null; description?:string|null; store?:Store & {vendor?:{id:number;name:string}}; category?:Category }
export interface Paginator<T> { data:T[]; current_page:number; last_page:number; per_page:number; total:number; from:number|null; to:number|null; links:{url:string|null;label:string;active:boolean}[]; prev_page_url:string|null; next_page_url:string|null }
export interface BookingSuccess { booking_id:number; booking_code:string; bike:string; vehicle_type?:string; driver_option?:string; driver_charge?:number; included_km?:number|null; store:string; city:string; starts_at:string; ends_at:string; delivery_type:string; total:number; status:string; documents_verified:boolean }
export interface SharedProps { auth:{user:User|null}; settings:Record<string,string>; flash:{success?:string|null;error?:string|null}; bookingSuccess?:BookingSuccess|null; partOrderSuccess?:PartOrderSuccess|null; vapidPublicKey?:string|null; [key:string]:unknown }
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
    vehicle_type?: 'bike'|'car'; driver_option?: 'self_drive'|'with_driver'; driver_charge?: string;
    km_per_day?: number|null; extra_km_charge?: string; included_km?: number|null;
    driven_km?: number|null; extra_km?: number; extra_km_amount?: string;
    settlement_method?: string|null; settlement_reference?: string|null;
    is_overdue?: boolean; overdue_preview?: OverduePreview|null;
    trip_photos?: TripPhoto[]; damage_items?: DamageItem[]; extensions?: BookingExtension[]; delivery_tasks?: DeliveryTask[];
}
export interface TripPhoto { id:number; booking_id:number; phase:'start'|'end'; angle:'front'|'back'|'left'|'right'; url:string; created_at:string }
export interface DamageItem { id:number; booking_id:number; angle?:string|null; description:string; amount:string; is_accident:boolean }
export interface BookingExtension { id:number; booking_id:number; old_ends_at:string; new_ends_at:string; reason?:string|null; status:string; amount:string; price_breakdown?:string|null; payment_status:string; payment_method?:string|null; decided_at?:string|null; requester?:{id:number;name:string}|null }
export interface Settlement { deposit:number; extra_hours:number; extra_hours_amount:number; damage_amount:number; accident_flag:boolean; early_return_refund:number; refund_amount:number; extra_payable:number; driven_km?:number|null; included_km?:number|null; km_per_day?:number|null; extra_km?:number; extra_km_charge?:number; extra_km_amount?:number; driver_option?:string; driver_charge?:number }
export interface OverduePreview { late_minutes:number; grace_minutes:number; extra_hours:number; hourly_rate:number; extra_amount:number; early_minutes:number; early_refund:number }
export interface CustomerDocument {
    id:number; user_id:number; type:string; number?:string|null; masked_number?:string|null;
    has_file:boolean; status:string; rejection_reason?:string|null; verified_at?:string|null; created_at:string;
}
export interface Quote { weeks:number; days:number; hours:number; rent:number; deposit:number; delivery_charge:number; total:number; breakdown:string; duration_hours:number; driver_option?:string; driver_charge?:number; driver_charge_per_day?:number; driver_available?:boolean; billed_days?:number; km_per_day?:number|null; extra_km_charge?:number; included_km?:number|null }

export interface DeliveryTask { id:number; booking_id:number; vendor_id:number; store_id:number; kind:'delivery'|'return_pickup'; status:string; status_label:string; assigned_to?:number|null; assigned_name?:string|null; scheduled_at:string; completed_at?:string|null; address?:string|null; pincode?:string|null; charge:string; charge_collected:boolean; notes?:string|null; map_url?:string|null; booking?: Booking & { customer?: User }; store?: Store; assignee?: {id:number;name:string}|null }
export interface EarningsSummary { bookings:number; rental_income:number; driver_income?:number; delivery_income:number; extra_hours_income:number; extra_km_income?:number; damage_deductions:number; parts_shop_income?:number; parts_shop_orders?:number; parts_shop_gst?:number; early_return_refunds:number; refunds_paid:number; gross:number; commission_percent:number|null; commission:number|null; vendor_net:number|null }
export interface PayoutInfo { all_time_gross:number; all_time_commission:number; all_time_net:number; payouts_paid:number; pending_balance:number }
export interface VendorPayout { id:number; vendor_id:number; amount:string; method:string; reference?:string|null; notes?:string|null; paid_at:string; vendor?:{id:number;name:string} }

export interface GpsPoint { id?: number; latitude: number; longitude: number; speed_kmh: number; ignition?: boolean; battery_percent?: number|null; source?: string; recorded_at: string; last_seen?: string; map_url?: string }
export interface FleetBike {
    id: number; name: string; registration_number: string; status: string; state: string; vehicle_type?: 'bike'|'car';
    category?: string|null; image_url: string; gps_device_id?: string|null; is_immobilised: boolean;
    store?: { id: number; name: string; city: string; latitude?: number|null; longitude?: number|null; geofence_radius_km?: number }|null;
    location?: (GpsPoint & { last_seen: string; map_url: string })|null;
    booking?: { id: number; booking_code: string; customer?: string|null; ends_at: string; is_overdue: boolean }|null;
}
export interface GpsCommandRow { id: number; bike_id: number; command: string; reason: string; status: string; provider?: string|null; provider_response?: string|null; speed_at_command?: number|null; created_at: string; requester?: { id: number; name: string; role: string }|null }
export interface GpsAlertRow { id: number; bike_id: number; store_id?: number|null; booking_id?: number|null; type: string; message: string; latitude?: number|null; longitude?: number|null; map_url?: string|null; acknowledged_at?: string|null; created_at: string; bike?: { id: number; name: string; registration_number: string }; store?: { id: number; name: string; city: string }|null; acknowledger?: { id: number; name: string }|null }

// ---- Phase 7: servicing + spare parts ----
export interface SparePart {
    id: number; store_id: number; name: string; sku: string; brand?: string|null; category?: string|null;
    compatible_vehicles?: string|null; purchase_price: string; selling_price: string; gst_percent: string;
    stock_qty: number; low_stock_threshold: number; unit: string; is_active: boolean;
    is_low_stock?: boolean; stock_value?: number; created_at: string;
    image_path?: string|null; image_url?: string|null; description?: string|null; price_incl_gst?: number;
    store?: { id: number; name: string; city: string; address?: string|null; phone?: string|null }|null;
}
export interface StockMovement {
    id: number; spare_part_id: number; type: string; qty_change: number; qty_after: number;
    unit_cost?: string|null; supplier?: string|null; invoice_no?: string|null; reason?: string|null;
    reference?: string|null; created_at: string; creator?: { id: number; name: string }|null;
}
export interface PartSaleItem {
    id: number; spare_part_id?: number|null; name_snapshot: string; sku_snapshot?: string|null; qty: number;
    unit_price: string; gst_percent: string; line_subtotal: string; line_gst: string; line_total: string;
}
export interface PartSale {
    id: number; store_id: number; sale_code: string; customer_name: string; customer_phone?: string|null;
    subtotal: string; gst_total: string; total: string; payment_method: string; payment_status: string;
    created_at: string; items?: PartSaleItem[];
    store?: { id: number; name: string; city: string; address?: string|null; phone?: string|null }|null;
    seller?: { id: number; name: string }|null;
}
export interface ServicePackage {
    id: number; store_id?: number|null; name: string; description?: string|null; price: string;
    duration_minutes: number; vehicle_type: string; is_active: boolean; sort_order: number; is_platform?: boolean;
    store?: { id: number; name: string; city: string }|null;
}
export interface ServiceJobItem {
    id: number; kind: 'labour'|'part'; spare_part_id?: number|null; description: string;
    sku_snapshot?: string|null; qty: number; unit_price: string; gst_percent: string;
    line_subtotal: string; line_gst: string; line_total: string; is_additional: boolean; stock_deducted: boolean;
    part?: { id: number; name: string; sku: string; stock_qty: number; unit: string }|null;
}
export interface ServiceJobEvent { id: number; status: string; note?: string|null; created_at: string; creator?: { id: number; name: string }|null }
export interface ServiceJob {
    id: number; job_code: string; store_id: number; customer_id?: number|null; customer_name: string;
    customer_phone?: string|null; source: string; vehicle_type: string; vehicle_registration: string;
    vehicle_model?: string|null; bike_id?: number|null; package_id?: number|null; issue_description?: string|null;
    scheduled_at?: string|null; pickup_drop: string; pickup_address?: string|null; status: string;
    mechanic_id?: number|null; mechanic_name?: string|null; odometer_in?: number|null;
    estimate_status: string; estimate_approved_at?: string|null; estimate_approved_by?: string|null;
    needs_reapproval: boolean; labour_total: string; parts_total: string; gst_total: string;
    grand_total: string; amount_paid: string; balance_due?: number; payment_method?: string|null;
    payment_status: string; next_service_km?: number|null; next_service_date?: string|null;
    delivered_at?: string|null; created_at: string;
    store?: { id: number; name: string; city: string; address?: string|null; phone?: string|null }|null;
    package?: ServicePackage|null; items?: ServiceJobItem[]; events?: ServiceJobEvent[];
    bike?: { id: number; name: string; registration_number: string; status: string }|null;
}
export interface WorkshopStats {
    today_jobs: number; open_jobs: number; ready_for_delivery: number; awaiting_approval: number;
    low_stock_parts: number; service_revenue_month: number; parts_sales_month: number; service_due: number;
    part_orders_placed?: number; part_orders_open?: number; parts_shop_month?: number;
}

// ---- Phase 11: customer spare-parts shop ----
export interface ShopPart {
    id: number; store_id: number; name: string; sku: string; brand?: string|null; category?: string|null;
    compatible_vehicles?: string|null; description?: string|null;
    selling_price: number; gst_percent: number; price_incl_gst: number;
    stock_qty: number; low_stock_threshold: number; is_low_stock: boolean; unit: string;
    image_url?: string|null;
    store?: { id: number; name: string; city: string; address?: string|null; phone?: string|null }|null;
}
export interface PartOrderItem {
    id: number; spare_part_id?: number|null; name_snapshot: string; sku_snapshot?: string|null;
    brand_snapshot?: string|null; image_snapshot?: string|null; image_url?: string|null; qty: number;
    unit_price: string; gst_percent: string; line_subtotal: string; line_gst: string; line_total: string;
}
export interface PartOrderEvent { id: number; status: string; note?: string|null; created_at: string; creator?: { id: number; name: string }|null }
export interface PartOrder {
    id: number; order_code: string; store_id: number; customer_id?: number|null;
    customer_name: string; customer_phone?: string|null; customer_email?: string|null;
    fulfillment: 'pickup'|'delivery'; delivery_address?: string|null; delivery_city?: string|null; delivery_pincode?: string|null;
    subtotal: string; gst_total: string; delivery_charge: string; total: string;
    payment_method: string; payment_status: string; payment_reference?: string|null;
    status: string; can_cancel: boolean; next_statuses: string[];
    notes?: string|null; cancel_reason?: string|null;
    delivered_at?: string|null; cancelled_at?: string|null; created_at: string;
    store?: { id: number; name: string; city: string; address?: string|null; phone?: string|null }|null;
    customer?: { id: number; name: string; email?: string; phone?: string|null }|null;
    items?: PartOrderItem[]; events?: PartOrderEvent[];
}
export interface PartOrderSuccess {
    order_id: number; order_code: string; store: string; city: string;
    fulfillment: string; total: number; payment_method: string; payment_status: string; items_count: number;
}
export interface DeliveryConfig { charge: number; free_above: number }
