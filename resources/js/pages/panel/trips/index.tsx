import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CalendarClock, Flag } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination, Stat, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Booking, Paginator } from '@/types';
import { fmtDT } from '../../customer/shared';

const FILTERS = [['active', 'Active trips'], ['overdue', 'Overdue'], ['returned', 'Awaiting check'], ['settled', 'Settled'], ['all', 'All trips']] as const;

export default function TripsIndex({ trips, filter, stats, isAdmin }: {
    trips: Paginator<Booking>; filter: string; stats: any; isAdmin: boolean;
}) {
    const base = isAdmin ? '/admin' : '/panel';
    return (
        <PanelLayout>
            <Head title="Trips" />
            <PageHead title="Trips" subtitle="Active bike & car trips, overdue returns, condition checks and deposit settlements." />
            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <Stat label="Active trips" value={stats.active} accent />
                <Stat label="Overdue" value={stats.overdue} hint={stats.overdue ? 'Needs a call to the customer' : 'All on time'} />
                <Stat label="Awaiting condition check" value={stats.returned} />
                <Stat label="Settled / completed" value={stats.settled} />
                <Stat label="Pending extensions" value={stats.pending_extensions} />
            </div>
            <div className="mb-5 flex flex-wrap gap-2">
                {FILTERS.map(([k, label]) => (
                    <button key={k} onClick={() => router.get(`${base}/trips`, { filter: k }, { preserveScroll: true })}
                        className={`rounded-full px-4 py-2 text-sm font-bold ${filter === k ? 'bg-[#0047ab] text-white' : 'bg-white text-slate-700 ring-1 ring-blue-100 hover:ring-blue-400'}`}>
                        {label}{k === 'overdue' && stats.overdue ? ` · ${stats.overdue}` : ''}{k === 'returned' && stats.returned ? ` · ${stats.returned}` : ''}
                    </button>
                ))}
            </div>
            <div className="rf-card">
                {trips.data.length === 0 ? <Empty text="No trips in this list right now." /> : (
                    <div className="rf-table-wrap"><table className="rf-table">
                        <thead><tr><th className="rf-th">Booking</th><th className="rf-th">Customer</th><th className="rf-th">Vehicle / Store</th><th className="rf-th">Trip window</th><th className="rf-th">Extra hours / km</th><th className="rf-th">Deposit</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>
                            {trips.data.map((b) => (
                                <tr key={b.id} className={b.is_overdue ? '!bg-red-50/70' : ''}>
                                    <td className="rf-td"><Link href={`${base}/bookings/${b.id}`} className="font-black text-blue-700 hover:underline">{b.booking_code}</Link>
                                        {b.is_overdue && <span className="mt-1 flex items-center gap-1 text-xs font-extrabold text-red-600"><AlertTriangle className="h-3.5 w-3.5" /> Overdue</span>}</td>
                                    <td className="rf-td"><span className="font-bold text-slate-800">{b.customer?.name}</span>
                                        <span className="block text-xs text-slate-400">{b.customer?.phone}</span></td>
                                    <td className="rf-td"><span className="flex items-center gap-2"><VehicleBadge type={b.vehicle_type ?? b.bike?.vehicle_type} /><span className="font-bold text-slate-800">{b.bike?.name}</span></span>
                                        <span className="block text-xs text-slate-400">{b.bike?.registration_number} · {b.store?.name}{b.vehicle_type==='car' ? ` · ${b.driver_option==='with_driver'?'With driver':'Self-drive'}` : ''}</span></td>
                                    <td className="rf-td whitespace-nowrap">{b.trip_started_at ? fmtDT(b.trip_started_at) : fmtDT(b.starts_at)}
                                        <span className="block text-xs text-slate-400">→ due {fmtDT(b.ends_at)}{b.trip_ended_at ? ` · returned ${fmtDT(b.trip_ended_at)}` : ''}</span></td>
                                    <td className="rf-td">{b.status === 'on_trip'
                                        ? (b.overdue_preview && b.overdue_preview.extra_hours > 0
                                            ? <span className="font-bold text-red-600">{b.overdue_preview.extra_hours}h · {inr(b.overdue_preview.extra_amount)}<span className="block text-xs font-semibold text-slate-400">accruing</span></span>
                                            : <span className="font-semibold text-slate-500">—</span>)
                                        : <span className="font-bold">{Number(b.extra_hours) > 0 ? `${b.extra_hours}h · ${inr(b.extra_hours_amount)}` : '—'}{Number(b.extra_km) > 0 && <span className="block text-xs font-bold text-red-600">+{b.extra_km} km · {inr(b.extra_km_amount)}</span>}</span>}</td>
                                    <td className="rf-td font-black">{inr(b.deposit_amount)}
                                        {['settled', 'completed'].includes(b.status) && <span className="block text-xs font-bold text-emerald-600">refunded {inr(b.refund_amount)}</span>}
                                        {Number(b.damage_amount) > 0 && <span className="block text-xs font-bold text-red-600">damage {inr(b.damage_amount)}</span>}</td>
                                    <td className="rf-td"><Badge value={b.status} />
                                        {b.status === 'returned' && <Link href={`${base}/bookings/${b.id}`} className="mt-1.5 flex items-center gap-1 text-xs font-extrabold text-blue-700 hover:underline"><Flag className="h-3.5 w-3.5" /> Check & settle</Link>}
                                        {b.status === 'on_trip' && <Link href={`${base}/bookings/${b.id}`} className="mt-1.5 flex items-center gap-1 text-xs font-extrabold text-blue-700 hover:underline"><CalendarClock className="h-3.5 w-3.5" /> Manage</Link>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table></div>
                )}
                <Pagination paginator={trips} label="trips" />
            </div>
        </PanelLayout>
    );
}
