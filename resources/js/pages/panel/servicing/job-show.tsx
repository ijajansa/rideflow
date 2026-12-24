import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Printer, Wrench } from 'lucide-react';
import { Badge, Field, PageHead } from '@/components/rideflow-ui';
import { fmtD, fmtDT, JobItemsTable, JobTimeline, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { ServiceJob, SparePart } from '@/types';

const NEXT: Record<string, { to: string; label: string; primary?: boolean }[]> = {
    booked: [{ to: 'received', label: 'Mark vehicle received', primary: true }, { to: 'cancelled', label: 'Cancel job' }],
    received: [{ to: 'inspection', label: 'Start inspection / estimate', primary: true }, { to: 'cancelled', label: 'Cancel job' }],
    inspection: [{ to: 'cancelled', label: 'Cancel job' }],
    approved: [{ to: 'in_progress', label: 'Start work', primary: true }, { to: 'cancelled', label: 'Cancel job' }],
    in_progress: [{ to: 'quality_check', label: 'Send to quality check', primary: true }, { to: 'cancelled', label: 'Cancel job' }],
    quality_check: [{ to: 'ready', label: 'QC passed — ready', primary: true }, { to: 'in_progress', label: 'Back to work' }],
    ready: [{ to: 'delivered', label: 'Deliver vehicle', primary: true }],
    delivered: [], cancelled: [],
};

interface Props {
    job: ServiceJob; parts: SparePart[];
    mechanics: { id: number; name: string; role: string }[]; history: ServiceJob[];
}

export default function JobShow({ job, parts, mechanics, history }: Props) {
    const base = panelBase();
    const closed = ['delivered', 'cancelled'].includes(job.status);
    const labour = useForm({ kind: 'labour', description: '', qty: 1, unit_price: '', gst_percent: 18, is_additional: false as boolean });
    const partForm = useForm({ kind: 'part', spare_part_id: '', qty: 1, unit_price: '', is_additional: false as boolean });
    const mechanicForm = useForm({ mechanic_id: job.mechanic_id ? String(job.mechanic_id) : '', mechanic_name: job.mechanic_name ?? '' });
    const payForm = useForm({
        amount_paid: job.amount_paid, payment_method: job.payment_method ?? 'cash',
        next_service_km: job.next_service_km ?? '', next_service_date: job.next_service_date ?? '',
    });
    const selectedPart = parts.find((p) => String(p.id) === partForm.data.spare_part_id);
    const canApprove = !closed && job.items && job.items.length > 0
        && ((job.status === 'inspection' && job.estimate_status !== 'approved') || job.needs_reapproval);

    return (
        <PanelLayout>
            <Head title={`Job card ${job.job_code}`} />
            <PageHead title={`Job card ${job.job_code}`}
                subtitle={`${job.vehicle_model ?? titleCase(job.vehicle_type)} · ${job.vehicle_registration} · ${job.store?.name}, ${job.store?.city}`}
                action={<span className="flex gap-2">
                    <Link href={`${base}/job-cards`} className="rf-btn rf-btn-ghost">All job cards</Link>
                    <Link href={`${base}/job-cards/${job.id}/invoice`} className="rf-btn rf-btn-han"><Printer className="h-4 w-4" /> Service bill</Link>
                </span>} />

            <div className="rf-card p-5">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                    <Badge value={job.status} /><Badge value={job.source} /><Badge value={job.payment_status} />
                    <span className="text-sm font-semibold text-slate-500">Estimate: <b className="text-slate-800">{titleCase(job.estimate_status)}</b>
                        {job.estimate_approved_by && <> · approved by {job.estimate_approved_by} {fmtDT(job.estimate_approved_at)}</>}</span>
                    {job.bike && <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-extrabold uppercase text-violet-800">Rental fleet · {job.bike.name}</span>}
                </div>
                <JobTimeline job={job} />
                {job.needs_reapproval && (
                    <p className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Additional work was added after approval — the customer must re-approve before this job moves ahead.
                    </p>
                )}
                {job.status === 'inspection' && job.estimate_status === 'pending' && (
                    <p className="mt-4 flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-900">
                        <Wrench className="mt-0.5 h-4 w-4 shrink-0" /> Estimate is with the customer. Work cannot start until it is approved (customer frontend or counter approval below).
                    </p>
                )}
                {!closed && (
                    <div className="mt-5 flex flex-wrap gap-2">
                        {(NEXT[job.status] ?? []).map((n) => (
                            <button key={n.to} onClick={() => router.post(`${base}/job-cards/${job.id}/transition`, { status: n.to })}
                                className={`rf-btn ${n.primary ? 'rf-btn-han' : n.to === 'cancelled' ? 'rf-btn-danger' : 'rf-btn-ghost'}`}>{n.label}</button>
                        ))}
                        {canApprove && (
                            <button onClick={() => router.post(`${base}/job-cards/${job.id}/approve-estimate`)} className="rf-btn rf-btn-dark">
                                <CheckCircle2 className="h-4 w-4" /> {job.needs_reapproval ? 'Record re-approval at counter' : 'Approve estimate at counter'}
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.3fr_.7fr]">
                <div className="space-y-5">
                    <div className="rf-card overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
                            <h2 className="font-black">Estimate / bill lines</h2>
                            <span className="text-sm font-semibold text-slate-500">Parts deduct from stock when added · prices are bill snapshots</span>
                        </div>
                        <JobItemsTable job={job} action={closed ? undefined : (itemId) =>
                            confirm('Remove this line? A part goes back to stock.') && router.delete(`${base}/job-cards/${job.id}/items/${itemId}`)} />
                    </div>

                    {!closed && (
                        <div className="grid gap-5 lg:grid-cols-2">
                            <form onSubmit={(e) => { e.preventDefault(); labour.post(`${base}/job-cards/${job.id}/items`, { onSuccess: () => labour.reset('description', 'unit_price') }); }} className="rf-card p-5">
                                <h3 className="font-black">Add labour</h3>
                                <div className="mt-3 space-y-3">
                                    <Field label="Work description" error={labour.errors.description}>
                                        <input className="rf-input" value={labour.data.description} onChange={(e) => labour.setData('description', e.target.value)} placeholder="e.g. Brake fitting labour" required />
                                    </Field>
                                    <div className="grid grid-cols-3 gap-2">
                                        <Field label="Qty"><input type="number" min="1" className="rf-input" value={labour.data.qty} onChange={(e) => labour.setData('qty', Number(e.target.value))} /></Field>
                                        <Field label="Rate ₹" error={labour.errors.unit_price}><input type="number" min="0" step="0.01" className="rf-input" value={labour.data.unit_price} onChange={(e) => labour.setData('unit_price', e.target.value)} required /></Field>
                                        <Field label="GST %"><input type="number" min="0" max="100" step="0.01" className="rf-input" value={labour.data.gst_percent} onChange={(e) => labour.setData('gst_percent', Number(e.target.value))} /></Field>
                                    </div>
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                        <input type="checkbox" checked={labour.data.is_additional} onChange={(e) => labour.setData('is_additional', e.target.checked)} className="h-4 w-4 accent-[#0047ab]" />
                                        Additional work (needs re-approval)
                                    </label>
                                    <button disabled={labour.processing} className="rf-btn rf-btn-han w-full">Add labour line</button>
                                </div>
                            </form>
                            <form onSubmit={(e) => { e.preventDefault(); partForm.post(`${base}/job-cards/${job.id}/items`, { onSuccess: () => partForm.reset('spare_part_id', 'unit_price') }); }} className="rf-card p-5">
                                <h3 className="font-black">Add part from inventory</h3>
                                <div className="mt-3 space-y-3">
                                    <Field label="Part (this store)" error={partForm.errors.spare_part_id}>
                                        <select className="rf-input" value={partForm.data.spare_part_id} onChange={(e) => partForm.setData('spare_part_id', e.target.value)} required>
                                            <option value="">Pick a part…</option>
                                            {parts.map((p) => <option key={p.id} value={p.id} disabled={p.stock_qty === 0}>
                                                {p.name} · {p.sku} · {inr(p.selling_price)} · stock {p.stock_qty} {p.unit}</option>)}
                                        </select>
                                    </Field>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Field label="Qty" error={partForm.errors.qty}><input type="number" min="1" className="rf-input" value={partForm.data.qty} onChange={(e) => partForm.setData('qty', Number(e.target.value))} /></Field>
                                        <Field label={`Bill rate ₹${selectedPart ? ` (default ${inr(selectedPart.selling_price)})` : ''}`}>
                                            <input type="number" min="0" step="0.01" className="rf-input" value={partForm.data.unit_price} onChange={(e) => partForm.setData('unit_price', e.target.value)} placeholder="Selling price" />
                                        </Field>
                                    </div>
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                        <input type="checkbox" checked={partForm.data.is_additional} onChange={(e) => partForm.setData('is_additional', e.target.checked)} className="h-4 w-4 accent-[#0047ab]" />
                                        Additional work (needs re-approval)
                                    </label>
                                    <button disabled={partForm.processing} className="rf-btn rf-btn-han w-full">Add part &amp; deduct stock</button>
                                </div>
                            </form>
                        </div>
                    )}

                    <div className="rf-card p-5">
                        <h2 className="font-black">Service history — {job.vehicle_registration}</h2>
                        {history.length === 0
                            ? <p className="mt-2 text-sm font-semibold text-slate-500">First recorded service for this registration.</p>
                            : <ul className="mt-3 space-y-2">{history.map((h) => (
                                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
                                    <span><Link href={`${base}/job-cards/${h.id}`} className="font-bold text-[#0047ab] hover:underline">{h.job_code}</Link>
                                        <span className="block text-xs font-semibold text-slate-500">{h.package?.name ?? h.issue_description ?? 'Service'} · {h.store?.city} · {fmtDT(h.created_at)}</span></span>
                                    <span className="flex items-center gap-2"><Badge value={h.status} /><b>{inr(h.grand_total)}</b></span>
                                </li>))}</ul>}
                    </div>
                </div>

                <div className="space-y-5">
                    <div className="rf-card p-5">
                        <h2 className="font-black">Customer &amp; vehicle</h2>
                        <dl className="mt-3 space-y-2.5 text-sm">
                            {[['Customer', `${job.customer_name}${job.customer_phone ? ` · ${job.customer_phone}` : ''}`],
                              ['Vehicle', `${job.vehicle_model ?? titleCase(job.vehicle_type)} · ${job.vehicle_registration}`],
                              ['Package', job.package?.name ?? '—'], ['Scheduled', fmtDT(job.scheduled_at)],
                              ['Pickup / drop', titleCase(job.pickup_drop) + (job.pickup_address ? ` · ${job.pickup_address}` : '')],
                              ['Odometer in', job.odometer_in ? `${job.odometer_in.toLocaleString('en-IN')} km` : '—'],
                              ['Mechanic', job.mechanic_name ?? 'Not assigned'],
                              ['Next service', job.next_service_date ? `${fmtD(job.next_service_date)}${job.next_service_km ? ` · ${job.next_service_km.toLocaleString('en-IN')} km` : ''}` : '—'],
                            ].map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-3"><dt className="font-semibold text-slate-500">{k}</dt><dd className="text-right font-bold text-slate-800">{v}</dd></div>
                            ))}
                        </dl>
                        {job.issue_description && <p className="mt-3 rounded-xl bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-900">{job.issue_description}</p>}
                    </div>

                    {!closed && (
                        <form onSubmit={(e) => { e.preventDefault(); mechanicForm.post(`${base}/job-cards/${job.id}/mechanic`); }} className="rf-card p-5">
                            <h2 className="font-black">Assign mechanic</h2>
                            <div className="mt-3 space-y-3">
                                <Field label="Staff / mechanic">
                                    <select className="rf-input" value={mechanicForm.data.mechanic_id} onChange={(e) => mechanicForm.setData('mechanic_id', e.target.value)}>
                                        <option value="">— pick staff —</option>
                                        {mechanics.map((m) => <option key={m.id} value={m.id}>{m.name} ({titleCase(m.role)})</option>)}
                                    </select>
                                </Field>
                                <Field label="…or type a name">
                                    <input className="rf-input" value={mechanicForm.data.mechanic_name} onChange={(e) => mechanicForm.setData('mechanic_name', e.target.value)} />
                                </Field>
                                <button disabled={mechanicForm.processing} className="rf-btn rf-btn-ghost w-full">Save mechanic</button>
                            </div>
                        </form>
                    )}

                    <form onSubmit={(e) => { e.preventDefault(); payForm.post(`${base}/job-cards/${job.id}/payment`); }} className="rf-card p-5">
                        <h2 className="font-black">Payment &amp; next service</h2>
                        <p className="mt-1 text-sm font-semibold text-slate-500">Bill {inr(job.grand_total)} · paid {inr(job.amount_paid)} · balance <b className="text-[#0047ab]">{inr(job.balance_due ?? 0)}</b></p>
                        <div className="mt-3 space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <Field label="Amount paid ₹" error={payForm.errors.amount_paid}>
                                    <input type="number" min="0" step="0.01" className="rf-input" value={payForm.data.amount_paid} onChange={(e) => payForm.setData('amount_paid', e.target.value)} />
                                </Field>
                                <Field label="Method" error={payForm.errors.payment_method}>
                                    <select className="rf-input" value={payForm.data.payment_method} onChange={(e) => payForm.setData('payment_method', e.target.value)}>
                                        <option value="cash">Cash</option><option value="upi">UPI</option>
                                        <option value="card">Card</option><option value="pending">Pending</option>
                                    </select>
                                </Field>
                                <Field label="Next service km" error={payForm.errors.next_service_km}>
                                    <input type="number" min="0" className="rf-input" value={payForm.data.next_service_km} onChange={(e) => payForm.setData('next_service_km', e.target.value)} />
                                </Field>
                                <Field label="Next service date" error={payForm.errors.next_service_date}>
                                    <input type="date" className="rf-input" value={payForm.data.next_service_date} onChange={(e) => payForm.setData('next_service_date', e.target.value)} />
                                </Field>
                            </div>
                            <button type="button" onClick={() => payForm.setData('amount_paid', job.grand_total)} className="text-sm font-extrabold text-blue-700 hover:underline">Mark full bill amount</button>
                            <button disabled={payForm.processing} className="rf-btn rf-btn-han w-full">Save payment &amp; reminder</button>
                        </div>
                    </form>

                    <div className="rf-card p-5">
                        <h2 className="font-black">Timeline</h2>
                        <ol className="mt-3 space-y-3">
                            {(job.events ?? []).map((ev) => (
                                <li key={ev.id} className="flex gap-3">
                                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#2e86ff]" />
                                    <span className="text-sm"><b className="text-slate-900">{titleCase(ev.status)}</b>
                                        <span className="block font-semibold text-slate-500">{ev.note}</span>
                                        <span className="block text-xs font-semibold text-slate-400">{fmtDT(ev.created_at)}{ev.creator ? ` · ${ev.creator.name}` : ''}</span></span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </div>
        </PanelLayout>
    );
}
