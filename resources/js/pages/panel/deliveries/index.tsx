import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, MapPin, Phone, Truck } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination, Stat, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { DeliveryTask, Paginator, Store, User } from '@/types';
import { fmtDT } from '../../customer/shared';

export default function Deliveries({ tasks, filters, date, stores, staff, stats, isAdmin, isStaff }: {
    tasks: Paginator<DeliveryTask>; filters: Record<string, string>; date: string; stores: Store[];
    staff: User[]; stats: Record<string, number>; isAdmin: boolean; isStaff: boolean;
}) {
    const base = isAdmin ? '/admin' : '/panel';
    const act = (t: DeliveryTask, data: Record<string, unknown>) => router.post(`${base}/deliveries/${t.id}`, data, { preserveScroll: true });
    return (
        <PanelLayout>
            <Head title="Deliveries" />
            <PageHead title={isStaff ? 'My deliveries' : 'Delivery queue'}
                subtitle="Bike & car deliveries to customer location and return pickups — assign staff, track status, collect the delivery charge." />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <Stat accent label="Deliveries today" value={stats.today_deliveries} hint="Vehicles going out" />
                <Stat label="Return pickups today" value={stats.today_pickups} hint="Vehicles coming back" />
                <Stat label="Out now" value={stats.out_now} hint="Staff on the road" />
                <Stat label="Unassigned" value={stats.unassigned} hint="Scheduled, no staff yet" />
                <Stat label="Charge to collect" value={inr(stats.charge_pending)} hint="Delivery charges pending" />
            </div>
            <div className="rf-card mt-6 overflow-hidden">
                <form onSubmit={(e) => { e.preventDefault(); const f = e.target as any; router.get(`${base}/deliveries`, { scope: f.scope.value, date: f.date.value || undefined, status: f.status.value || undefined, kind: f.kind.value || undefined, store_id: f.store_id.value || undefined }, { preserveState: true }); }}
                    className="flex flex-wrap items-end gap-2 p-4">
                    <label className="block"><span className="rf-label">View</span>
                        <select name="scope" defaultValue={filters.scope ?? 'today'} className="rf-input !w-auto">
                            <option value="today">Today / date</option><option value="all">All upcoming & past</option>
                        </select></label>
                    <label className="block"><span className="rf-label">Date</span>
                        <input type="date" name="date" defaultValue={date} className="rf-input !w-auto" /></label>
                    <label className="block"><span className="rf-label">Type</span>
                        <select name="kind" defaultValue={filters.kind ?? ''} className="rf-input !w-auto">
                            <option value="">Delivery + return pickup</option><option value="delivery">Delivery</option><option value="return_pickup">Return pickup</option>
                        </select></label>
                    <label className="block"><span className="rf-label">Status</span>
                        <select name="status" defaultValue={filters.status ?? ''} className="rf-input !w-auto">
                            <option value="">All statuses</option>
                            {['scheduled', 'out_for_delivery', 'delivered', 'collected', 'cancelled'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                        </select></label>
                    {!isStaff && <label className="block"><span className="rf-label">Store</span>
                        <select name="store_id" defaultValue={filters.store_id ?? ''} className="rf-input !w-auto">
                            <option value="">All stores</option>
                            {stores.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.city}</option>)}
                        </select></label>}
                    <button className="rf-btn rf-btn-han">Filter</button>
                </form>
                <div className="rf-table-wrap"><table className="rf-table min-w-[980px]">
                    <thead><tr><th className="rf-th">Task</th><th className="rf-th">Customer</th><th className="rf-th">Address</th><th className="rf-th">Staff</th><th className="rf-th">Charge</th><th className="rf-th">Status</th><th className="rf-th text-right">Action</th></tr></thead>
                    <tbody>
                        {tasks.data.map((t) => (
                            <tr key={t.id}>
                                <td className="rf-td">
                                    <span className="flex items-center gap-2"><Badge value={t.kind} /><VehicleBadge type={t.booking?.vehicle_type ?? t.booking?.bike?.vehicle_type} /><b className="text-slate-900">{t.booking?.bike?.name}</b>{t.booking?.vehicle_type==='car' && <Badge value={t.booking.driver_option} />}</span>
                                    <span className="block text-xs text-slate-400">{t.booking?.booking_code} · {t.booking?.bike?.registration_number} · {t.store?.city}</span>
                                    <span className="block text-xs font-bold text-blue-700">{fmtDT(t.scheduled_at)}</span>
                                </td>
                                <td className="rf-td">{t.booking?.customer?.name}
                                    {t.booking?.customer?.phone && <a href={`tel:${t.booking.customer.phone}`} className="flex items-center gap-1 text-xs font-bold text-blue-700"><Phone className="h-3 w-3" />{t.booking.customer.phone}</a>}
                                </td>
                                <td className="rf-td max-w-56"><span className="line-clamp-2 text-sm">{t.address} {t.pincode}</span>
                                    {t.map_url && <a href={t.map_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-bold text-blue-700"><MapPin className="h-3 w-3" /> Open in Maps</a>}
                                </td>
                                <td className="rf-td">
                                    {isStaff ? <span className="font-bold">{t.assigned_name ?? 'Unassigned'}</span> : (
                                        <select value={t.assigned_to ?? ''} onChange={(e) => act(t, { assigned_to: e.target.value || null })} className="rf-input !w-44 !py-1.5 text-sm">
                                            <option value="">— Assign staff —</option>
                                            {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({titleCase(s.role)})</option>)}
                                        </select>)}
                                </td>
                                <td className="rf-td">{Number(t.charge) > 0 ? <>{inr(t.charge)}<span className={`block text-xs font-bold ${t.charge_collected ? 'text-emerald-600' : 'text-amber-600'}`}>{t.charge_collected ? 'Collected' : 'To collect'}</span></> : <span className="text-slate-400">—</span>}</td>
                                <td className="rf-td"><Badge value={t.status} /><span className="block text-xs text-slate-400">{t.status_label}</span></td>
                                <td className="rf-td"><div className="flex flex-wrap justify-end gap-1.5">
                                    {t.status === 'scheduled' && <button onClick={() => act(t, { status: 'out_for_delivery' })} className="rf-btn rf-btn-han !px-3 !py-1.5 text-xs"><Truck className="h-3.5 w-3.5" /> {t.kind === 'delivery' ? 'Out for delivery' : 'On the way'}</button>}
                                    {t.status === 'out_for_delivery' && <button onClick={() => act(t, { status: t.kind === 'delivery' ? 'delivered' : 'collected', charge_collected: true })} className="rf-btn rf-btn-dark !px-3 !py-1.5 text-xs"><CheckCircle2 className="h-3.5 w-3.5" /> {t.kind === 'delivery' ? 'Delivered' : 'Collected'}</button>}
                                    {Number(t.charge) > 0 && !t.charge_collected && !['cancelled'].includes(t.status) && <button onClick={() => act(t, { charge_collected: true })} className="rf-btn rf-btn-ghost !px-3 !py-1.5 text-xs">Mark charge collected</button>}
                                    {!isStaff && <Link href={`${base}/bookings/${t.booking_id}`} className="rf-btn rf-btn-ghost !px-3 !py-1.5 text-xs">Booking</Link>}
                                </div></td>
                            </tr>
                        ))}
                    </tbody>
                </table>{tasks.data.length === 0 && <Empty text="No delivery tasks for this view. Delivery bookings create tasks automatically." />}</div>
                <Pagination paginator={tasks} label="delivery tasks" />
            </div>
        </PanelLayout>
    );
}
