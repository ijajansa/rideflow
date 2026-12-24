import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, BarChart3, Download, FileCheck2, History, IndianRupee, Radar, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Badge, Empty, PageHead, Stat, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import { fmtDT } from '../../customer/shared';

interface Row { label: string; bookings: number; gross: number }
interface Report {
    range: { from: string; to: string; days: number };
    totals: Record<string, number>;
    by_status: Row[]; by_source: Row[]; by_store: Row[]; by_category: Row[]; by_vehicle_type?: Row[];
    parts_shop_by_status?: { label: string; orders: number; gmv: number }[];
    top_parts?: { label: string; qty: number; gmv: number }[];
    revenue_trend: { date: string; label: string; bookings: number; revenue: number }[];
    utilisation: { bike_id: number; vehicle_type?: string; bike: string; registration: string; store?: string; city?: string; category?: string; status: string; bookings: number; booked_hours: number; utilisation_percent: number; revenue: number }[];
    top_bikes: Report['utilisation'];
    top_customers: { label: string; phone?: string; bookings: number; gross: number }[];
    doc_aging: Record<string, number>;
    doc_pending: { booking_id: number; booking_code: string; customer?: string; phone?: string; bike?: string; store?: string; age_hours: number; documents: { type: string; status: string }[] }[];
    gps_by_type: { type: string; total: number; open: number }[];
    recent_audit: { id: number; action: string; description: string; actor?: string; actor_role?: string; booking_id?: number; created_at: string }[];
}

function BreakTable({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
    const max = Math.max(1, ...rows.map((r) => r.bookings));
    return (
        <div className="rf-card overflow-hidden">
            <h2 className="px-5 pt-5 font-black">{title}</h2>
            {rows.length === 0 ? <Empty text={empty} /> : (
                <div className="rf-table-wrap mt-2"><table className="rf-table !min-w-0">
                    <thead><tr><th className="rf-th">Name</th><th className="rf-th">Bookings</th><th className="rf-th text-right">Earning gross</th></tr></thead>
                    <tbody>{rows.map((r) => (
                        <tr key={r.label}>
                            <td className="rf-td">
                                <span className="font-bold text-slate-800">{r.label}</span>
                                <span className="mt-1 block h-1.5 rounded-full bg-blue-50">
                                    <span className="block h-1.5 rounded-full bg-[#0047ab]" style={{ width: `${Math.max(4, (r.bookings / max) * 100)}%` }} />
                                </span>
                            </td>
                            <td className="rf-td font-black">{r.bookings}</td>
                            <td className="rf-td text-right font-black">{inr(r.gross)}</td>
                        </tr>))}
                    </tbody>
                </table></div>
            )}
        </div>
    );
}

export default function Reports({ report, filters, isAdmin }: { report: Report; filters: { from: string; to: string }; isAdmin: boolean }) {
    const base = isAdmin ? '/admin' : '/panel';
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const apply = (f: string, t: string) => router.get(`${base}/reports`, { from: f, to: t }, { preserveScroll: true });
    const preset = (days: number) => {
        const end = new Date(); const start = new Date(); start.setDate(end.getDate() - (days - 1));
        const iso = (d: Date) => d.toISOString().slice(0, 10);
        setFrom(iso(start)); setTo(iso(end)); apply(iso(start), iso(end));
    };
    const t = report.totals;
    const maxTrend = Math.max(1, ...report.revenue_trend.map((d) => d.revenue));
    const exportUrl = (type: string) => `${base}/reports/export?type=${type}&from=${filters.from}&to=${filters.to}`;

    return (
        <PanelLayout>
            <Head title="Reports" />
            <PageHead title={isAdmin ? 'Platform reports' : 'My reports'}
                subtitle={`${isAdmin ? 'Every vendor and store' : 'Your stores only'} · ${report.range.from} → ${report.range.to} (${report.range.days} days) · revenue = confirmed-or-later bookings by trip start, deposit excluded.`}
                action={<a href={exportUrl('bookings')} className="rf-btn rf-btn-han"><Download className="h-4 w-4" /> Bookings CSV</a>} />

            <div className="rf-card mb-6 flex flex-wrap items-end gap-2.5 p-4">
                <label className="block"><span className="rf-label">From</span>
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rf-input !w-auto" /></label>
                <label className="block"><span className="rf-label">To</span>
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rf-input !w-auto" /></label>
                <button onClick={() => apply(from, to)} className="rf-btn rf-btn-han">Apply range</button>
                {[7, 30, 90].map((d) => (
                    <button key={d} onClick={() => preset(d)} className="rf-btn rf-btn-ghost">Last {d} days</button>
                ))}
                <span className="ml-auto flex flex-wrap gap-2">
                    {[['revenue', 'Revenue CSV'], ['utilisation', 'Utilisation CSV'], ['summary', 'Summary CSV']].map(([type, label]) => (
                        <a key={type} href={exportUrl(type)} className="rf-btn rf-btn-ghost !px-3.5 !py-2 text-[13px]">
                            <Download className="h-3.5 w-3.5" /> {label}
                        </a>
                    ))}
                </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat accent label="Revenue (rental + parts shop)" value={inr(t.total_revenue ?? t.revenue)} hint={`Rental ${inr(t.revenue)} (${t.earning_bookings} earning bookings) + parts shop ex-GST ${inr(t.parts_shop_income ?? 0)}`} />
                <Stat label="Total bookings" value={t.bookings} hint={`${t.cancellations} cancelled (${t.cancellation_rate_percent}%)`} />
                <Stat label="Extra hours + km + damage" value={inr(t.extra_hours_amount + (t.extra_km_amount ?? 0) + t.damage_amount)} hint={`${t.extra_hours} extra hrs ${inr(t.extra_hours_amount)} · ${t.extra_km ?? 0} extra km ${inr(t.extra_km_amount ?? 0)} · damage ${inr(t.damage_amount)}`} />
                <Stat label="Parts shop" value={inr(t.parts_shop_gmv ?? 0)} hint={`${t.parts_shop_orders ?? 0} earning orders · GST collected ${inr(t.parts_shop_gst ?? 0)} · pending docs ${t.pending_verification}`} />
            </div>

            {/* Revenue trend */}
            <div className="rf-card mt-6 p-5">
                <h2 className="flex items-center gap-2 font-black"><BarChart3 className="h-5 w-5 text-blue-700" /> Revenue trend</h2>
                {t.revenue === 0 ? <Empty text="No revenue in this range yet — confirmed bookings will chart here." /> : (
                    <>
                        <div className="mt-5 flex h-44 items-end gap-[3px]" role="img" aria-label="Daily revenue bar chart">
                            {report.revenue_trend.map((d) => (
                                <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${d.label}: ${inr(d.revenue)} · ${d.bookings} bookings`}>
                                    <div className={`w-full rounded-t-md transition group-hover:brightness-125 ${d.revenue > 0 ? 'rf-han-gradient-soft' : 'bg-blue-50'}`}
                                        style={{ height: `${Math.max(2, (d.revenue / maxTrend) * 100)}%`, minHeight: 3 }} />
                                </div>
                            ))}
                        </div>
                        <div className="mt-2 flex justify-between text-[11px] font-bold text-slate-400">
                            <span>{report.revenue_trend[0]?.label}</span>
                            <span>Peak {inr(maxTrend)} / day</span>
                            <span>{report.revenue_trend[report.revenue_trend.length - 1]?.label}</span>
                        </div>
                    </>
                )}
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-2">
                <BreakTable title="Bookings by status" rows={report.by_status} empty="No bookings in this range." />
                <BreakTable title="Bookings by source" rows={report.by_source} empty="No bookings in this range." />
                <BreakTable title="Bookings by store" rows={report.by_store} empty="No bookings in this range." />
                <BreakTable title="Bookings by category" rows={report.by_category} empty="No bookings in this range." />
                <BreakTable title="Bikes vs cars" rows={report.by_vehicle_type ?? []} empty="No bookings in this range." />
            </div>

            {/* Utilisation */}
            <div className="rf-card mt-6 overflow-hidden">
                <h2 className="px-5 pt-5 font-black">Vehicle utilisation <span className="text-sm font-semibold text-slate-400">— booked hours ÷ hours in range, top 15</span></h2>
                {report.utilisation.length === 0 ? <Empty text="No vehicles in scope yet." /> : (
                    <div className="rf-table-wrap mt-2"><table className="rf-table">
                        <thead><tr><th className="rf-th">Vehicle</th><th className="rf-th">Store</th><th className="rf-th">Bookings</th><th className="rf-th">Booked hours</th><th className="rf-th">Utilisation</th><th className="rf-th text-right">Revenue</th></tr></thead>
                        <tbody>{report.utilisation.map((u) => (
                            <tr key={u.bike_id}>
                                <td className="rf-td"><span className="flex items-center gap-2"><VehicleBadge type={u.vehicle_type} /><b className="text-slate-800">{u.bike}</b></span><span className="block text-xs text-slate-400">{u.registration} · {u.category}</span></td>
                                <td className="rf-td">{u.city}<span className="block text-xs text-slate-400">{u.store}</span></td>
                                <td className="rf-td font-black">{u.bookings}</td>
                                <td className="rf-td">{u.booked_hours}h</td>
                                <td className="rf-td">
                                    <span className="flex items-center gap-2">
                                        <span className="h-2 w-24 overflow-hidden rounded-full bg-blue-50">
                                            <span className="block h-full rounded-full bg-[#0047ab]" style={{ width: `${u.utilisation_percent}%` }} />
                                        </span>
                                        <b className="text-slate-800">{u.utilisation_percent}%</b>
                                    </span>
                                </td>
                                <td className="rf-td text-right font-black">{inr(u.revenue)}</td>
                            </tr>))}
                        </tbody>
                    </table></div>
                )}
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-2">
                <div className="rf-card overflow-hidden">
                    <h2 className="px-5 pt-5 font-black">Top vehicles by revenue</h2>
                    {report.top_bikes.filter((b) => b.revenue > 0).length === 0 ? <Empty text="No earning vehicles in this range." /> : (
                        <ul className="divide-y divide-slate-100 px-5 py-2">
                            {report.top_bikes.filter((b) => b.revenue > 0).map((b, i) => (
                                <li key={b.bike_id} className="flex items-center justify-between gap-3 py-3">
                                    <span className="flex items-center gap-3">
                                        <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-50 text-sm font-black text-[#0047ab]">{i + 1}</span>
                                        <span><span className="flex items-center gap-2"><VehicleBadge type={b.vehicle_type} /><b className="block text-sm text-slate-800">{b.bike}</b></span>
                                            <span className="text-xs font-semibold text-slate-400">{b.registration} · {b.city} · {b.bookings} bookings</span></span>
                                    </span>
                                    <b className="text-[#0047ab]">{inr(b.revenue)}</b>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="rf-card overflow-hidden">
                    <h2 className="px-5 pt-5 font-black">Top customers by revenue</h2>
                    {report.top_customers.length === 0 ? <Empty text="No earning customers in this range." /> : (
                        <ul className="divide-y divide-slate-100 px-5 py-2">
                            {report.top_customers.map((c, i) => (
                                <li key={c.label + i} className="flex items-center justify-between gap-3 py-3">
                                    <span className="flex items-center gap-3">
                                        <span className="grid h-8 w-8 place-items-center rounded-full rf-han-gradient-soft text-sm font-black text-white">{c.label.charAt(0)}</span>
                                        <span><b className="block text-sm text-slate-800">{c.label}</b>
                                            <span className="text-xs font-semibold text-slate-400">{c.phone ?? ''} · {c.bookings} bookings</span></span>
                                    </span>
                                    <b className="text-[#0047ab]">{inr(c.gross)}</b>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-2">
                <div className="rf-card overflow-hidden">
                    <h2 className="px-5 pt-5 font-black">Parts shop by order status</h2>
                    {(report.parts_shop_by_status ?? []).length === 0 ? <Empty text="No parts orders in this range." /> : (
                        <ul className="divide-y divide-slate-100 px-5 py-2">
                            {(report.parts_shop_by_status ?? []).map((r) => (
                                <li key={r.label} className="flex items-center justify-between gap-3 py-3">
                                    <span><b className="block text-sm text-slate-800">{r.label}</b>
                                        <span className="text-xs font-semibold text-slate-400">{r.orders} orders</span></span>
                                    <b className="text-[#0047ab]">{inr(r.gmv)}</b>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="rf-card overflow-hidden">
                    <h2 className="px-5 pt-5 font-black">Top selling parts</h2>
                    {(report.top_parts ?? []).length === 0 ? <Empty text="No earning part sales in this range." /> : (
                        <ul className="divide-y divide-slate-100 px-5 py-2">
                            {(report.top_parts ?? []).map((r, i) => (
                                <li key={r.label} className="flex items-center justify-between gap-3 py-3">
                                    <span className="flex items-center gap-3">
                                        <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-50 text-sm font-black text-[#0047ab]">{i + 1}</span>
                                        <span><b className="block text-sm text-slate-800">{r.label}</b>
                                            <span className="text-xs font-semibold text-slate-400">{r.qty} sold</span></span>
                                    </span>
                                    <b className="text-[#0047ab]">{inr(r.gmv)}</b>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-3">
                <div className="rf-card p-5">
                    <h2 className="flex items-center gap-2 font-black"><XCircle className="h-5 w-5 text-red-500" /> Cancellations</h2>
                    <dl className="mt-4 space-y-2.5 text-sm">
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Cancelled bookings</dt><dd className="font-black">{t.cancellations} ({t.cancellation_rate_percent}%)</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Cancellation charges kept</dt><dd className="font-black">{inr(t.cancellation_charges)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refunds on cancellations</dt><dd className="font-black">{inr(t.cancellation_refunds)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Deposit refunds (settled)</dt><dd className="font-black">{inr(t.deposit_refunds)}</dd></div>
                    </dl>
                    <h2 className="mt-6 flex items-center gap-2 font-black"><IndianRupee className="h-5 w-5 text-blue-700" /> Extra hours, km & damage</h2>
                    <dl className="mt-4 space-y-2.5 text-sm">
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Extra hours billed</dt><dd className="font-black">{t.extra_hours}h · {inr(t.extra_hours_amount)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Extra km billed (cars)</dt><dd className="font-black">{t.extra_km ?? 0} km · {inr(t.extra_km_amount ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver charges</dt><dd className="font-black">{inr(t.driver_amount ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Damage deductions</dt><dd className="font-black">{inr(t.damage_amount)}</dd></div>
                    </dl>
                </div>

                <div className="rf-card p-5">
                    <h2 className="flex items-center gap-2 font-black"><FileCheck2 className="h-5 w-5 text-amber-500" /> Document verification pending</h2>
                    <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                        {[['< 1 day', report.doc_aging.under_1_day], ['1–3 days', report.doc_aging['1_to_3_days']],
                          ['3–7 days', report.doc_aging['3_to_7_days']], ['7+ days', report.doc_aging.over_7_days]].map(([label, n]) => (
                            <div key={label as string} className={`rounded-xl px-2 py-3 ${Number(n) > 0 ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-slate-50'}`}>
                                <p className="text-xl font-black">{n}</p>
                                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{label}</p>
                            </div>
                        ))}
                    </div>
                    {report.doc_pending.length === 0 ? <Empty text="All pending bookings have verified documents." /> : (
                        <ul className="mt-3 divide-y divide-slate-100">
                            {report.doc_pending.map((d) => (
                                <li key={d.booking_id} className="py-2.5 text-sm">
                                    <Link href={`${base}/bookings/${d.booking_id}`} className="font-black text-blue-700 hover:underline">{d.booking_code}</Link>
                                    <span className="font-semibold text-slate-600"> · {d.customer} · {d.bike}</span>
                                    <span className="block text-xs font-semibold text-slate-400">
                                        Waiting {d.age_hours >= 24 ? `${Math.floor(d.age_hours / 24)}d ${d.age_hours % 24}h` : `${d.age_hours}h`} · {d.store} · {d.documents.map((x) => `${titleCase(x.type)}: ${x.status}`).join(' · ') || 'no documents'}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="rf-card p-5">
                    <h2 className="flex items-center gap-2 font-black"><Radar className="h-5 w-5 text-blue-700" /> GPS alerts in range</h2>
                    <ul className="mt-4 space-y-2.5">
                        {report.gps_by_type.map((g) => (
                            <li key={g.type} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                                <span className="flex items-center gap-2 font-bold text-slate-700">
                                    {g.open > 0 && <AlertTriangle className="h-4 w-4 text-red-500" />} {titleCase(g.type)}
                                </span>
                                <span className="font-semibold text-slate-500">{g.total} total · <b className={g.open ? 'text-red-600' : 'text-slate-700'}>{g.open} open</b></span>
                            </li>
                        ))}
                    </ul>
                    <Link href={`${base}/gps/alerts`} className="rf-btn rf-btn-ghost mt-4 w-full">Open GPS alerts</Link>
                </div>
            </div>

            <div className="rf-card mt-6 overflow-hidden">
                <h2 className="flex items-center gap-2 px-5 pt-5 font-black"><History className="h-5 w-5 text-blue-700" /> Recent audit log</h2>
                {report.recent_audit.length === 0 ? <Empty text="No audited actions yet — verify/confirm/settlement/immobilise/payout actions appear here." /> : (
                    <div className="rf-table-wrap mt-2"><table className="rf-table">
                        <thead><tr><th className="rf-th">When</th><th className="rf-th">Action</th><th className="rf-th">Detail</th><th className="rf-th">By</th></tr></thead>
                        <tbody>{report.recent_audit.map((a) => (
                            <tr key={a.id}>
                                <td className="rf-td whitespace-nowrap">{fmtDT(a.created_at)}</td>
                                <td className="rf-td"><Badge value={a.action.split('.')[0]} /> <span className="text-xs font-bold text-slate-400">{a.action}</span></td>
                                <td className="rf-td">{a.booking_id
                                    ? <Link href={`${base}/bookings/${a.booking_id}`} className="font-semibold text-slate-700 hover:text-blue-700 hover:underline">{a.description}</Link>
                                    : a.description}</td>
                                <td className="rf-td">{a.actor ?? 'System'}<span className="block text-xs text-slate-400">{a.actor_role ? titleCase(a.actor_role) : ''}</span></td>
                            </tr>))}
                        </tbody>
                    </table></div>
                )}
            </div>
        </PanelLayout>
    );
}
