import { Link } from '@inertiajs/react';
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList, IndianRupee, Package, ShoppingBag, Wrench } from 'lucide-react';
import { inr, titleCase } from '@/lib/format';
import type { ServiceJob, WorkshopStats } from '@/types';

export const JOB_FLOW = ['booked', 'received', 'inspection', 'approved', 'in_progress', 'quality_check', 'ready', 'delivered'] as const;

export const panelBase = () => (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel');

export const fmtDT = (s?: string | null) =>
    s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
export const fmtD = (s?: string | null) =>
    s ? new Date(s + (s.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Horizontal lifecycle tracker for a job card. */
export function JobTimeline({ job }: { job: ServiceJob }) {
    if (job.status === 'cancelled') {
        return <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">This job card was cancelled.</div>;
    }
    const current = JOB_FLOW.indexOf(job.status as (typeof JOB_FLOW)[number]);
    return (
        <div className="overflow-x-auto pb-1">
            <ol className="flex min-w-[640px] items-start">
                {JOB_FLOW.map((step, i) => (
                    <li key={step} className="relative flex-1 text-center">
                        {i > 0 && <span className={`absolute left-[-50%] top-4 h-1 w-full rounded ${i <= current ? 'bg-[#0047ab]' : 'bg-slate-200'}`} />}
                        <span className={`relative z-10 mx-auto grid h-8 w-8 place-items-center rounded-full text-xs font-black ring-4 ring-white ${i < current ? 'bg-[#0047ab] text-white' : i === current ? 'bg-[#2e86ff] text-white shadow-[0_0_0_5px_rgba(46,134,255,.25)]' : 'bg-slate-200 text-slate-500'}`}>
                            {i < current ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                        </span>
                        <span className={`mt-1.5 block px-1 text-[11px] font-extrabold leading-tight ${i === current ? 'text-[#0047ab]' : 'text-slate-500'}`}>{titleCase(step)}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

/** Labour + parts lines with GST breakup — estimate and final bill share this. */
export function JobItemsTable({ job, action }: { job: ServiceJob; action?: (itemId: number) => void }) {
    const items = job.items ?? [];
    if (items.length === 0) return <p className="px-5 py-6 text-sm font-semibold text-slate-500">No labour or part lines yet — add the estimate below.</p>;
    return (
        <div className="rf-table-wrap">
            <table className="rf-table">
                <thead><tr>
                    <th className="rf-th">Work / part</th><th className="rf-th">Qty</th><th className="rf-th">Rate (ex-GST)</th>
                    <th className="rf-th">GST</th><th className="rf-th text-right">Amount</th>{action && <th className="rf-th" />}
                </tr></thead>
                <tbody>
                    {items.map((it) => (
                        <tr key={it.id}>
                            <td className="rf-td">
                                <span className="font-bold text-slate-900">{it.description}</span>
                                <span className="block text-xs font-semibold text-slate-400">
                                    {it.kind === 'part' ? `Part${it.sku_snapshot ? ` · ${it.sku_snapshot}` : ''}${it.stock_deducted ? ' · stock deducted' : ''}` : 'Labour'}
                                    {it.is_additional && <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-800">Additional</span>}
                                </span>
                            </td>
                            <td className="rf-td">{it.qty}</td>
                            <td className="rf-td">{inr(it.unit_price)}</td>
                            <td className="rf-td">{Number(it.gst_percent)}% · {inr(it.line_gst)}</td>
                            <td className="rf-td text-right font-black text-slate-900">{inr(it.line_total)}</td>
                            {action && <td className="rf-td text-right"><button onClick={() => action(it.id)} className="text-xs font-extrabold text-red-600 hover:underline">Remove</button></td>}
                        </tr>
                    ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-100 text-sm">
                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">Labour (ex-GST)</td><td className="rf-td text-right font-bold">{inr(job.labour_total)}</td>{action && <td />}</tr>
                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">Parts (ex-GST)</td><td className="rf-td text-right font-bold">{inr(job.parts_total)}</td>{action && <td />}</tr>
                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">GST</td><td className="rf-td text-right font-bold">{inr(job.gst_total)}</td>{action && <td />}</tr>
                    <tr><td colSpan={4} className="rf-td font-black text-slate-900">Grand total</td><td className="rf-td text-right text-base font-black text-[#0047ab]">{inr(job.grand_total)}</td>{action && <td />}</tr>
                    {Number(job.amount_paid) > 0 && (
                        <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">Paid{job.payment_method ? ` via ${job.payment_method.toUpperCase()}` : ''} · balance {inr(job.balance_due ?? 0)}</td>
                            <td className="rf-td text-right font-bold text-emerald-600">{inr(job.amount_paid)}</td>{action && <td />}</tr>
                    )}
                </tfoot>
            </table>
        </div>
    );
}

/** Dashboard widgets: today's jobs, ready, low stock, service revenue. */
export function WorkshopStrip({ workshop, base }: { workshop?: WorkshopStats; base: string }) {
    if (!workshop) return null;
    const cards = [
        { label: "Today's jobs", value: workshop.today_jobs, hint: `${workshop.open_jobs} open job cards`, href: `${base}/job-cards`, icon: CalendarClock },
        { label: 'Ready for delivery', value: workshop.ready_for_delivery, hint: `${workshop.awaiting_approval} awaiting estimate approval`, href: `${base}/job-cards?status=ready`, icon: ClipboardList },
        { label: 'Low-stock parts', value: workshop.low_stock_parts, hint: 'At or below threshold', href: `${base}/spare-parts?low_stock=1`, icon: Package },
        { label: 'Service revenue (month)', value: inr(workshop.service_revenue_month), hint: `Counter part sales ${inr(workshop.parts_sales_month)} · ${workshop.service_due} service due`, href: `${base}/servicing`, icon: IndianRupee },
        { label: 'Parts orders to confirm', value: workshop.part_orders_placed ?? 0, hint: `${workshop.part_orders_open ?? 0} open shop orders · shop ${inr(workshop.parts_shop_month ?? 0)} this month`, href: `${base}/part-orders`, icon: ShoppingBag },
    ];
    return (
        <div className="mt-6">
            <p className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#0047ab]"><Wrench className="h-4 w-4" /> Workshop — servicing &amp; spare parts</p>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {cards.map((c) => (
                    <Link key={c.label} href={c.href} className="rf-card group p-5 transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-16px_rgba(0,40,94,.4)]">
                        <p className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[.12em] text-slate-500">{c.label}
                            <c.icon className={`h-4 w-4 ${(c.label === 'Low-stock parts' && workshop.low_stock_parts > 0) || (c.label === 'Parts orders to confirm' && (workshop.part_orders_placed ?? 0) > 0) ? 'text-amber-500' : 'text-[#0047ab]'}`} /></p>
                        <p className="mt-2 text-3xl font-black tracking-tight text-[#00285e]">{c.value}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">{c.hint}</p>
                    </Link>
                ))}
            </div>
            {workshop.awaiting_approval > 0 && (
                <p className="mt-3 flex items-center gap-2 text-sm font-bold text-amber-700"><AlertTriangle className="h-4 w-4" />
                    {workshop.awaiting_approval} estimate{workshop.awaiting_approval === 1 ? '' : 's'} waiting for customer approval — work cannot start until approved.</p>
            )}
        </div>
    );
}
