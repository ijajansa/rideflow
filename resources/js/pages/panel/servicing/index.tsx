import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarClock, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import { fmtD, fmtDT, panelBase, WorkshopStrip } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, ServiceJob, ServicePackage, SparePart, Store, WorkshopStats } from '@/types';

interface Props {
    stats: WorkshopStats; packages: Paginator<ServicePackage>; editing: ServicePackage | null;
    stores: Store[]; isSuperadmin: boolean; todayJobs: ServiceJob[]; readyJobs: ServiceJob[];
    lowStock: SparePart[]; dueList: ServiceJob[];
}

export default function ServicingIndex({ stats, packages, editing, stores, isSuperadmin, todayJobs, readyJobs, lowStock, dueList }: Props) {
    const base = panelBase();
    const form = useForm({
        store_id: editing?.store_id ? String(editing.store_id) : '', name: editing?.name ?? '',
        description: editing?.description ?? '', price: editing?.price ?? '', duration_minutes: editing?.duration_minutes ?? 60,
        vehicle_type: editing?.vehicle_type ?? 'bike', is_active: editing?.is_active ?? true, sort_order: editing?.sort_order ?? 0,
    });
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) form.put(`${base}/servicing/packages/${editing.id}`);
        else form.post(`${base}/servicing/packages`, { onSuccess: () => form.reset() });
    };
    const jobRow = (j: ServiceJob) => (
        <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
            <span className="min-w-0">
                <Link href={`${base}/job-cards/${j.id}`} className="font-bold text-slate-900 hover:text-blue-700">{j.job_code}</Link>
                <span className="block truncate text-xs font-semibold text-slate-500">{j.vehicle_model ?? titleCase(j.vehicle_type)} · {j.vehicle_registration} · {j.customer_name} · {j.store?.city}</span>
            </span>
            <span className="flex items-center gap-2"><Badge value={j.status} /><b className="text-sm text-[#0047ab]">{inr(j.grand_total)}</b></span>
        </li>
    );
    return (
        <PanelLayout>
            <Head title="Servicing" />
            <PageHead title="Servicing" subtitle="Workshop overview — today's jobs, ready vehicles, low-stock parts, next-service reminders and service packages."
                action={<Link href={`${base}/job-cards`} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> New job card</Link>} />
            <WorkshopStrip workshop={stats} base={base} />

            <div className="mt-6 grid items-start gap-5 xl:grid-cols-3">
                <div className="rf-card p-5">
                    <h2 className="flex items-center gap-2 font-black"><CalendarClock className="h-5 w-5 text-blue-600" /> Today&apos;s jobs</h2>
                    {todayJobs.length === 0 ? <Empty title="No jobs today" text="Booked and walk-in jobs scheduled for today will appear here." />
                        : <ul className="mt-4 space-y-2.5">{todayJobs.map(jobRow)}</ul>}
                    <p className="mt-3 text-xs font-semibold text-slate-400">Scheduled: {todayJobs.map((j) => fmtDT(j.scheduled_at)).slice(0, 1)[0] ?? '—'} onwards</p>
                </div>
                <div className="rf-card p-5">
                    <h2 className="font-black">Ready for delivery</h2>
                    {readyJobs.length === 0 ? <Empty title="Nothing ready" text="Vehicles that pass quality check land here for customer pickup." />
                        : <ul className="mt-4 space-y-2.5">{readyJobs.map(jobRow)}</ul>}
                    <h2 className="mt-6 font-black">Low-stock parts</h2>
                    {lowStock.length === 0 ? <p className="mt-2 text-sm font-semibold text-slate-500">All parts are above their threshold.</p>
                        : <ul className="mt-3 space-y-2">{lowStock.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm">
                                <span><b className="text-slate-800">{p.name}</b><span className="block text-xs font-semibold text-slate-500">{p.sku} · {p.store?.city}</span></span>
                                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-800">{p.stock_qty} / {p.low_stock_threshold} {p.unit}</span>
                            </li>))}</ul>}
                    <Link href={`${base}/spare-parts?low_stock=1`} className="mt-3 inline-block text-sm font-bold text-blue-700">Open low-stock list →</Link>
                </div>
                <div className="rf-card p-5">
                    <h2 className="font-black">Next service due (30 days)</h2>
                    {dueList.length === 0 ? <Empty title="No reminders due" text="Delivered jobs with a next-service date appear here before they fall due." />
                        : <ul className="mt-4 space-y-2.5">{dueList.map((j) => (
                            <li key={j.id} className="rounded-xl bg-slate-50 px-4 py-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <b className="text-slate-900">{j.vehicle_registration}</b>
                                    <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-extrabold text-blue-800">{fmtD(j.next_service_date)}</span>
                                </div>
                                <p className="mt-1 text-xs font-semibold text-slate-500">{j.vehicle_model} · {j.customer_name} · {j.customer_phone ?? ''}{j.next_service_km ? ` · at ${j.next_service_km.toLocaleString('en-IN')} km` : ''} · {j.store?.city}</p>
                            </li>))}</ul>}
                </div>
            </div>

            <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1.25fr_.75fr]">
                <div className="rf-card overflow-hidden">
                    <div className="px-5 pt-5"><h2 className="flex items-center gap-2 font-black"><Wrench className="h-5 w-5 text-blue-600" /> Service packages</h2>
                        <p className="mt-1 text-sm text-slate-500">Platform packages (superadmin) show at every store; store packages belong to one store. Prices are ex-GST labour.</p></div>
                    <div className="rf-table-wrap mt-2"><table className="rf-table">
                        <thead><tr><th className="rf-th">Package</th><th className="rf-th">For</th><th className="rf-th">Store</th><th className="rf-th">Duration</th><th className="rf-th">Price</th><th className="rf-th" /></tr></thead>
                        <tbody>{packages.data.map((p) => (
                            <tr key={p.id}>
                                <td className="rf-td"><b className="text-slate-900">{p.name}</b>{!p.is_active && <span className="ml-2"><Badge value="inactive" /></span>}
                                    <span className="block max-w-md text-xs font-semibold text-slate-400">{p.description}</span></td>
                                <td className="rf-td"><Badge value={p.vehicle_type} /></td>
                                <td className="rf-td">{p.is_platform ? <span className="font-bold text-blue-700">All stores</span> : `${p.store?.name}, ${p.store?.city}`}</td>
                                <td className="rf-td">{p.duration_minutes} min</td>
                                <td className="rf-td font-black text-[#0047ab]">{inr(p.price)}</td>
                                <td className="rf-td"><span className="flex gap-2">
                                    {(isSuperadmin || !p.is_platform) && <>
                                        <Link href={`${base}/servicing?edit=${p.id}`} className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-blue-100 hover:text-blue-700" aria-label="Edit package"><Pencil className="h-4 w-4" /></Link>
                                        <button onClick={() => confirm(`Delete package "${p.name}"?`) && router.delete(`${base}/servicing/packages/${p.id}`)} className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100" aria-label="Delete package"><Trash2 className="h-4 w-4" /></button>
                                    </>}
                                </span></td>
                            </tr>))}</tbody>
                    </table></div>
                    <Pagination paginator={packages} label="packages" />
                </div>

                <form onSubmit={submit} className="rf-card p-5">
                    <h2 className="font-black">{editing ? `Edit package — ${editing.name}` : 'Add service package'}</h2>
                    <div className="mt-4 space-y-4">
                        <Field label={isSuperadmin ? 'Store (blank = all stores)' : 'Store'} error={form.errors.store_id}>
                            <select className="rf-input" value={form.data.store_id} onChange={(e) => form.setData('store_id', e.target.value)}>
                                <option value="">{isSuperadmin ? 'All stores (platform package)' : 'Pick a store'}</option>
                                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                            </select>
                        </Field>
                        <Field label="Package name" error={form.errors.name}>
                            <input className="rf-input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="General Service — Bike" required />
                        </Field>
                        <Field label="Description" error={form.errors.description}>
                            <textarea className="rf-input" rows={3} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} placeholder="What is included…" />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Price ₹ (ex-GST)" error={form.errors.price}>
                                <input type="number" min="0" step="0.01" className="rf-input" value={form.data.price} onChange={(e) => form.setData('price', e.target.value)} required />
                            </Field>
                            <Field label="Duration (minutes)" error={form.errors.duration_minutes}>
                                <input type="number" min="5" className="rf-input" value={form.data.duration_minutes} onChange={(e) => form.setData('duration_minutes', Number(e.target.value))} required />
                            </Field>
                            <Field label="Vehicle type" error={form.errors.vehicle_type}>
                                <select className="rf-input" value={form.data.vehicle_type} onChange={(e) => form.setData('vehicle_type', e.target.value)}>
                                    <option value="bike">Bike</option><option value="car">Car</option><option value="both">Bike &amp; car</option>
                                </select>
                            </Field>
                            <Field label="Sort order" error={form.errors.sort_order}>
                                <input type="number" min="0" className="rf-input" value={form.data.sort_order} onChange={(e) => form.setData('sort_order', Number(e.target.value))} />
                            </Field>
                        </div>
                        <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                            <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} className="h-4 w-4 accent-[#0047ab]" /> Active — visible to customers
                        </label>
                        <div className="flex gap-2">
                            <button disabled={form.processing} className="rf-btn rf-btn-han flex-1">{editing ? 'Save package' : 'Add package'}</button>
                            {editing && <Link href={`${base}/servicing`} className="rf-btn rf-btn-ghost">Cancel</Link>}
                        </div>
                    </div>
                </form>
            </div>
        </PanelLayout>
    );
}
