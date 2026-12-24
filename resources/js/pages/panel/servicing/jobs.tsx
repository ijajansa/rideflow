import { Head, Link, router, useForm } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import { fmtDT, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, ServiceJob, ServicePackage, Store, WorkshopStats } from '@/types';

interface Props {
    jobs: Paginator<ServiceJob>; filters: Record<string, string>; stores: Store[];
    mechanics: { id: number; name: string; role: string; store_id?: number | null }[];
    packages: ServicePackage[]; stats: WorkshopStats;
}
const STATUSES = ['booked', 'received', 'inspection', 'approved', 'in_progress', 'quality_check', 'ready', 'delivered', 'cancelled'];

export default function Jobs({ jobs, filters, stores, mechanics, packages, stats }: Props) {
    const base = panelBase();
    const [showForm, setShowForm] = useState(false);
    const form = useForm({
        store_id: stores[0] ? String(stores[0].id) : '', customer_name: '', customer_phone: '',
        vehicle_type: 'bike', vehicle_registration: '', vehicle_model: '', package_id: '',
        issue_description: '', scheduled_at: '', pickup_drop: 'none', pickup_address: '',
        odometer_in: '', mechanic_id: '', mechanic_name: '', status: 'received',
    });
    const apply = (patch: Record<string, string>) => router.get(`${base}/job-cards`, { ...filters, ...patch }, { preserveScroll: true });
    const storePackages = packages.filter((p) => !p.store_id || String(p.store_id) === form.data.store_id);
    return (
        <PanelLayout>
            <Head title="Job Cards" />
            <PageHead title="Job Cards" subtitle={`Newest first · ${stats.open_jobs} open · ${stats.ready_for_delivery} ready for delivery · ${stats.awaiting_approval} awaiting estimate approval.`}
                action={<button onClick={() => setShowForm(!showForm)} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> Walk-in job</button>} />

            {showForm && (
                <form onSubmit={(e) => { e.preventDefault(); form.post(`${base}/job-cards`); }} className="rf-card mb-6 p-5">
                    <h2 className="font-black">Walk-in job card</h2>
                    <p className="mt-1 text-sm text-slate-500">Counter entry — the vehicle is received straight into the workshop.</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Field label="Store" error={form.errors.store_id}>
                            <select className="rf-input" value={form.data.store_id} onChange={(e) => form.setData('store_id', e.target.value)} required>
                                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                            </select>
                        </Field>
                        <Field label="Customer name" error={form.errors.customer_name}>
                            <input className="rf-input" value={form.data.customer_name} onChange={(e) => form.setData('customer_name', e.target.value)} required />
                        </Field>
                        <Field label="Customer phone" error={form.errors.customer_phone}>
                            <input className="rf-input" value={form.data.customer_phone} onChange={(e) => form.setData('customer_phone', e.target.value)} placeholder="+91 …" />
                        </Field>
                        <Field label="Vehicle type" error={form.errors.vehicle_type}>
                            <select className="rf-input" value={form.data.vehicle_type} onChange={(e) => form.setData('vehicle_type', e.target.value)}>
                                <option value="bike">Bike</option><option value="car">Car</option>
                            </select>
                        </Field>
                        <Field label="Registration number" error={form.errors.vehicle_registration}>
                            <input className="rf-input uppercase" value={form.data.vehicle_registration} onChange={(e) => form.setData('vehicle_registration', e.target.value)} placeholder="MH12AB1234" required />
                        </Field>
                        <Field label="Vehicle model" error={form.errors.vehicle_model}>
                            <input className="rf-input" value={form.data.vehicle_model} onChange={(e) => form.setData('vehicle_model', e.target.value)} placeholder="Honda Activa 6G" />
                        </Field>
                        <Field label="Service package (optional)" error={form.errors.package_id}>
                            <select className="rf-input" value={form.data.package_id} onChange={(e) => form.setData('package_id', e.target.value)}>
                                <option value="">No package — issue only</option>
                                {storePackages.map((p) => <option key={p.id} value={p.id}>{p.name} · {inr(p.price)}</option>)}
                            </select>
                        </Field>
                        <Field label="Odometer (km)" error={form.errors.odometer_in}>
                            <input type="number" min="0" className="rf-input" value={form.data.odometer_in} onChange={(e) => form.setData('odometer_in', e.target.value)} />
                        </Field>
                        <Field label="Mechanic" error={form.errors.mechanic_id}>
                            <select className="rf-input" value={form.data.mechanic_id} onChange={(e) => form.setData('mechanic_id', e.target.value)}>
                                <option value="">Assign later</option>
                                {mechanics.map((m) => <option key={m.id} value={m.id}>{m.name} ({titleCase(m.role)})</option>)}
                            </select>
                        </Field>
                        <Field label="…or mechanic name" error={form.errors.mechanic_name}>
                            <input className="rf-input" value={form.data.mechanic_name} onChange={(e) => form.setData('mechanic_name', e.target.value)} />
                        </Field>
                        <Field label="Pickup / drop" error={form.errors.pickup_drop}>
                            <select className="rf-input" value={form.data.pickup_drop} onChange={(e) => form.setData('pickup_drop', e.target.value)}>
                                <option value="none">Customer brings vehicle</option><option value="pickup">Pickup</option>
                                <option value="drop">Drop after service</option><option value="both">Pickup &amp; drop</option>
                            </select>
                        </Field>
                        <Field label="Scheduled" error={form.errors.scheduled_at}>
                            <input type="datetime-local" className="rf-input" value={form.data.scheduled_at} onChange={(e) => form.setData('scheduled_at', e.target.value)} />
                        </Field>
                        <Field label="Issue / work needed" error={form.errors.issue_description} className="sm:col-span-2 xl:col-span-4">
                            <textarea className="rf-input" rows={2} value={form.data.issue_description} onChange={(e) => form.setData('issue_description', e.target.value)} placeholder="Describe the issue…" />
                        </Field>
                    </div>
                    <div className="mt-4 flex gap-2">
                        <button disabled={form.processing} className="rf-btn rf-btn-han">Create job card</button>
                        <button type="button" onClick={() => setShowForm(false)} className="rf-btn rf-btn-ghost">Cancel</button>
                    </div>
                </form>
            )}

            <div className="rf-card overflow-hidden">
                <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
                    <label className="relative min-w-56 flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input defaultValue={filters.q ?? ''} placeholder="Job code, reg no, customer, phone…"
                            onKeyDown={(e) => e.key === 'Enter' && apply({ q: (e.target as HTMLInputElement).value })}
                            className="rf-input !pl-9" />
                    </label>
                    <select className="rf-input !w-auto" value={filters.status ?? ''} onChange={(e) => apply({ status: e.target.value })}>
                        <option value="">All statuses</option>
                        {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                    </select>
                    <select className="rf-input !w-auto" value={filters.store_id ?? ''} onChange={(e) => apply({ store_id: e.target.value })}>
                        <option value="">All stores</option>
                        {stores.map((s) => <option key={s.id} value={s.id}>{s.city}</option>)}
                    </select>
                    <select className="rf-input !w-auto" value={filters.source ?? ''} onChange={(e) => apply({ source: e.target.value })}>
                        <option value="">All sources</option><option value="online">Online</option>
                        <option value="walk_in">Walk-in</option><option value="rental">Rental fleet</option>
                    </select>
                </div>
                {jobs.data.length === 0 ? <Empty title="No job cards" text="Customer service bookings and walk-in jobs will appear here, newest first." /> : (
                    <div className="rf-table-wrap"><table className="rf-table">
                        <thead><tr><th className="rf-th">Job card</th><th className="rf-th">Vehicle</th><th className="rf-th">Customer</th><th className="rf-th">Store</th><th className="rf-th">Scheduled</th><th className="rf-th">Status</th><th className="rf-th">Estimate / bill</th><th className="rf-th">Payment</th></tr></thead>
                        <tbody>{jobs.data.map((j) => (
                            <tr key={j.id}>
                                <td className="rf-td"><Link href={`${base}/job-cards/${j.id}`} className="font-black text-[#0047ab] hover:underline">{j.job_code}</Link>
                                    <span className="block text-xs font-semibold text-slate-400">{titleCase(j.source)} · booked {fmtDT(j.created_at)}</span></td>
                                <td className="rf-td"><b className="text-slate-900">{j.vehicle_model ?? titleCase(j.vehicle_type)}</b>
                                    <span className="block text-xs font-semibold text-slate-400">{j.vehicle_registration} · {titleCase(j.vehicle_type)}</span></td>
                                <td className="rf-td">{j.customer_name}<span className="block text-xs font-semibold text-slate-400">{j.customer_phone ?? ''}</span></td>
                                <td className="rf-td">{j.store?.city}<span className="block max-w-44 truncate text-xs font-semibold text-slate-400">{j.store?.name}</span></td>
                                <td className="rf-td whitespace-nowrap">{fmtDT(j.scheduled_at)}</td>
                                <td className="rf-td"><Badge value={j.status} />
                                    {j.needs_reapproval && <span className="mt-1 block text-[11px] font-extrabold text-amber-700">Re-approval needed</span>}
                                    {j.status === 'inspection' && j.estimate_status === 'pending' && <span className="mt-1 block text-[11px] font-extrabold text-amber-700">Estimate pending</span>}</td>
                                <td className="rf-td font-black text-slate-900">{inr(j.grand_total)}</td>
                                <td className="rf-td"><Badge value={j.payment_status} /></td>
                            </tr>))}</tbody>
                    </table></div>
                )}
                <Pagination paginator={jobs} label="job cards" />
            </div>
        </PanelLayout>
    );
}
