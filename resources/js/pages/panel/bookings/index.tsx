import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarCheck, CheckCircle2, Plus, Printer, Search, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, PageHead, Pagination, Stat, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Bike, Booking, Paginator, Store, User } from '@/types';
import { fmtDT } from '../../customer/shared';


export default function BookingsIndex({ bookings, filters, stores, stats, isAdmin }: {
    bookings: Paginator<Booking>; filters: any; stores: Store[]; stats: any; isAdmin: boolean;
}) {
    const base = isAdmin ? '/admin' : '/panel';
    const [q, setQ] = useState(filters.q ?? '');
    const apply = (patch: any) => router.get(`${base}/bookings`, { ...filters, ...patch }, { preserveScroll: true, preserveState: true });
    return (
        <PanelLayout>
            <Head title="Bookings" />
            <PageHead title="Bookings" subtitle="Online and walk-in bookings across your stores — newest booking first."
                action={<Link href={`${base}/bookings/create`} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> Walk-in booking</Link>} />
            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Stat label="Pending confirmation" value={stats.pending} accent />
                <Stat label="Upcoming bookings" value={stats.upcoming} />
                <Stat label="Pickups today" value={stats.today_pickups} />
                <Stat label="Collected (paid)" value={inr(stats.revenue)} />
                <Stat label="On trip now" value={stats.on_trip ?? 0} hint={stats.overdue ? `${stats.overdue} overdue` : 'None overdue'} />
                <Stat label="Awaiting condition check" value={stats.awaiting_check ?? 0} />
            </div>
            <div className="rf-card">
                <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
                    <form onSubmit={(e) => { e.preventDefault(); apply({ q: q || undefined }); }} className="flex min-w-[220px] flex-1 gap-2">
                        <label className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200">
                            <Search className="h-4 w-4 text-slate-400" />
                            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code, customer, vehicle…" className="w-full bg-transparent py-2.5 text-sm font-semibold outline-none" />
                        </label>
                        <button className="rf-btn rf-btn-dark">Search</button>
                    </form>
                    <select value={filters.status ?? ''} onChange={(e) => apply({ status: e.target.value || undefined })} className="rf-input !w-auto">
                        <option value="">All statuses</option>
                        {['pending','confirmed','on_trip','returned','settled','completed','rejected','cancelled'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                    </select>
                    <select value={filters.vehicle_type ?? ''} onChange={(e) => apply({ vehicle_type: e.target.value || undefined })} className="rf-input !w-auto">
                        <option value="">Bikes + cars</option>
                        <option value="bike">Bikes only</option>
                        <option value="car">Cars only</option>
                    </select>
                    <select value={filters.source ?? ''} onChange={(e) => apply({ source: e.target.value || undefined })} className="rf-input !w-auto">
                        <option value="">Online + walk-in</option>
                        <option value="online">Online</option>
                        <option value="walk_in">Walk-in</option>
                    </select>
                    <select value={filters.store_id ?? ''} onChange={(e) => apply({ store_id: e.target.value || undefined })} className="rf-input !w-auto">
                        <option value="">All stores</option>
                        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <input type="date" value={filters.from ?? ''} onChange={(e) => apply({ from: e.target.value || undefined })} className="rf-input !w-auto" aria-label="From date" />
                    <input type="date" value={filters.to ?? ''} onChange={(e) => apply({ to: e.target.value || undefined })} className="rf-input !w-auto" aria-label="To date" />
                </div>
                {bookings.data.length === 0 ? <Empty text="No bookings match these filters." /> : (
                    <div className="rf-table-wrap"><table className="rf-table">
                        <thead><tr><th className="rf-th">Booking</th><th className="rf-th">Customer</th><th className="rf-th">Vehicle / Store</th><th className="rf-th">Window</th><th className="rf-th">Handover</th><th className="rf-th">Total</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>
                            {bookings.data.map((b) => (
                                <tr key={b.id}>
                                    <td className="rf-td"><Link href={`${base}/bookings/${b.id}`} className="font-black text-blue-700 hover:underline">{b.booking_code}</Link>
                                        <span className="block text-xs font-semibold text-slate-400">{titleCase(b.source)} · booked {fmtDT(b.created_at)}</span></td>
                                    <td className="rf-td"><span className="font-bold text-slate-800">{b.customer?.name}</span>
                                        <span className="block text-xs text-slate-400">{b.customer?.phone ?? b.customer?.email}</span></td>
                                    <td className="rf-td"><span className="flex items-center gap-2"><VehicleBadge type={b.vehicle_type ?? b.bike?.vehicle_type} /><span className="font-bold text-slate-800">{b.bike?.name}</span></span>
                                        <span className="block text-xs text-slate-400">{b.store?.name} · {b.store?.city}{b.vehicle_type === 'car' ? ` · ${b.driver_option === 'with_driver' ? 'With driver' : 'Self-drive'}` : ''}</span></td>
                                    <td className="rf-td whitespace-nowrap">{fmtDT(b.starts_at)}<span className="block text-xs text-slate-400">→ {fmtDT(b.ends_at)}</span></td>
                                    <td className="rf-td">{b.delivery_type === 'delivery' ? 'Delivery' : 'Self pickup'}</td>
                                    <td className="rf-td font-black">{inr(b.total_amount)}<span className="block"><Badge value={b.payment_status} /></span></td>
                                    <td className="rf-td"><Badge value={b.status} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table></div>
                )}
                <Pagination paginator={bookings} label="bookings" />
            </div>
        </PanelLayout>
    );
}
