import { Head, Link, router, useForm } from '@inertiajs/react';
import { Plus, Printer, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import { fmtDT, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Paginator, PartSale, SparePart, Store, WorkshopStats } from '@/types';

interface Props {
    sales: Paginator<PartSale>; filters: Record<string, string>; stores: Store[];
    parts: SparePart[]; stats: WorkshopStats;
}
interface Line { spare_part_id: string; qty: number; unit_price: string; [key: string]: string | number }

export default function PartSales({ sales, filters, stores, parts, stats }: Props) {
    const base = panelBase();
    const [showForm, setShowForm] = useState(false);
    const form = useForm<{ store_id: string; customer_name: string; customer_phone: string; payment_method: string; items: Line[] }>({
        store_id: stores[0] ? String(stores[0].id) : '', customer_name: '', customer_phone: '',
        payment_method: 'cash', items: [{ spare_part_id: '', qty: 1, unit_price: '' }],
    });
    const storeParts = parts.filter((p) => String(p.store_id) === form.data.store_id);
    const setLine = (i: number, patch: { spare_part_id?: string; qty?: number; unit_price?: string }) =>
        form.setData('items', form.data.items.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const totals = form.data.items.reduce((acc, l) => {
        const part = parts.find((p) => String(p.id) === l.spare_part_id);
        if (!part) return acc;
        const price = l.unit_price === '' ? Number(part.selling_price) : Number(l.unit_price);
        const sub = price * l.qty;
        return { sub: acc.sub + sub, gst: acc.gst + (sub * Number(part.gst_percent)) / 100 };
    }, { sub: 0, gst: 0 });

    return (
        <PanelLayout>
            <Head title="Part Sales" />
            <PageHead title="Part Sales" subtitle={`Counter sales, newest first · part sales this month ${inr(stats.parts_sales_month)} · stock deducts automatically.`}
                action={<button onClick={() => setShowForm(!showForm)} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> New counter sale</button>} />

            {showForm && (
                <form onSubmit={(e) => { e.preventDefault(); form.post(`${base}/part-sales`); }} className="rf-card mb-6 p-5">
                    <h2 className="font-black">Counter sale</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Field label="Store" error={form.errors.store_id}>
                            <select className="rf-input" value={form.data.store_id}
                                onChange={(e) => { form.setData('store_id', e.target.value); form.setData('items', [{ spare_part_id: '', qty: 1, unit_price: '' }]); }} required>
                                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                            </select>
                        </Field>
                        <Field label="Customer name" error={form.errors.customer_name}>
                            <input className="rf-input" value={form.data.customer_name} onChange={(e) => form.setData('customer_name', e.target.value)} required />
                        </Field>
                        <Field label="Customer phone" error={form.errors.customer_phone}>
                            <input className="rf-input" value={form.data.customer_phone} onChange={(e) => form.setData('customer_phone', e.target.value)} placeholder="+91 …" />
                        </Field>
                        <Field label="Payment" error={form.errors.payment_method}>
                            <select className="rf-input" value={form.data.payment_method} onChange={(e) => form.setData('payment_method', e.target.value)}>
                                <option value="cash">Cash</option><option value="upi">UPI</option>
                                <option value="card">Card</option><option value="pending">Pending (credit)</option>
                            </select>
                        </Field>
                    </div>
                    <div className="mt-5 space-y-3">
                        {form.data.items.map((line, i) => {
                            const part = parts.find((p) => String(p.id) === line.spare_part_id);
                            return (
                                <div key={i} className="grid items-end gap-3 rounded-2xl bg-slate-50 p-3.5 sm:grid-cols-[1fr_110px_150px_130px_40px]">
                                    <Field label={`Part ${i + 1}`}>
                                        <select className="rf-input" value={line.spare_part_id} onChange={(e) => setLine(i, { spare_part_id: e.target.value })} required>
                                            <option value="">Pick a part…</option>
                                            {storeParts.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku} · {inr(p.selling_price)} + {Number(p.gst_percent)}% GST · stock {p.stock_qty}</option>)}
                                        </select>
                                    </Field>
                                    <Field label="Qty"><input type="number" min="1" className="rf-input" value={line.qty} onChange={(e) => setLine(i, { qty: Number(e.target.value) })} /></Field>
                                    <Field label={`Rate ₹${part ? ` (default ${inr(part.selling_price)})` : ''}`}>
                                        <input type="number" min="0" step="0.01" className="rf-input" value={line.unit_price} onChange={(e) => setLine(i, { unit_price: e.target.value })} placeholder="Selling price" />
                                    </Field>
                                    <p className="pb-2.5 text-right font-black text-slate-900">
                                        {part ? inr(((line.unit_price === '' ? Number(part.selling_price) : Number(line.unit_price)) * line.qty) * (1 + Number(part.gst_percent) / 100)) : '—'}
                                    </p>
                                    <button type="button" aria-label="Remove line" disabled={form.data.items.length === 1}
                                        onClick={() => form.setData('items', form.data.items.filter((_, j) => j !== i))}
                                        className="mb-1 rounded-lg bg-red-50 p-2.5 text-red-600 hover:bg-red-100 disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
                                </div>
                            );
                        })}
                    </div>
                    {form.errors.items && <p className="rf-error mt-2">{form.errors.items}</p>}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <button type="button" onClick={() => form.setData('items', [...form.data.items, { spare_part_id: '', qty: 1, unit_price: '' }])}
                            className="rf-btn rf-btn-ghost"><Plus className="h-4 w-4" /> Add line</button>
                        <p className="text-sm font-semibold text-slate-500">Subtotal {inr(totals.sub)} · GST {inr(totals.gst)} ·
                            <b className="ml-1 text-lg font-black text-[#0047ab]">{inr(totals.sub + totals.gst)}</b></p>
                    </div>
                    <div className="mt-4 flex gap-2">
                        <button disabled={form.processing} className="rf-btn rf-btn-han">Save sale &amp; print invoice</button>
                        <button type="button" onClick={() => setShowForm(false)} className="rf-btn rf-btn-ghost">Cancel</button>
                    </div>
                </form>
            )}

            <div className="rf-card overflow-hidden">
                <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
                    <label className="relative min-w-56 flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input defaultValue={filters.q ?? ''} placeholder="Sale code, customer, phone…"
                            onKeyDown={(e) => e.key === 'Enter' && router.get(`${base}/part-sales`, { ...filters, q: (e.target as HTMLInputElement).value }, { preserveScroll: true })}
                            className="rf-input !pl-9" />
                    </label>
                    <select className="rf-input !w-auto" value={filters.store_id ?? ''}
                        onChange={(e) => router.get(`${base}/part-sales`, { ...filters, store_id: e.target.value }, { preserveScroll: true })}>
                        <option value="">All stores</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.city}</option>)}
                    </select>
                </div>
                {sales.data.length === 0 ? <Empty title="No counter sales yet" text="Sell a part over the counter and the GST invoice appears here." /> : (
                    <div className="rf-table-wrap"><table className="rf-table">
                        <thead><tr><th className="rf-th">Sale</th><th className="rf-th">Customer</th><th className="rf-th">Items</th><th className="rf-th">Store</th><th className="rf-th">Subtotal + GST</th><th className="rf-th">Total</th><th className="rf-th">Payment</th><th className="rf-th" /></tr></thead>
                        <tbody>{sales.data.map((s) => (
                            <tr key={s.id}>
                                <td className="rf-td"><b className="text-[#0047ab]">{s.sale_code}</b>
                                    <span className="block text-xs font-semibold text-slate-400">{fmtDT(s.created_at)}</span></td>
                                <td className="rf-td">{s.customer_name}<span className="block text-xs font-semibold text-slate-400">{s.customer_phone ?? ''}</span></td>
                                <td className="rf-td">{(s.items ?? []).map((it) => `${it.name_snapshot} × ${it.qty}`).join(', ')}</td>
                                <td className="rf-td">{s.store?.city}</td>
                                <td className="rf-td whitespace-nowrap">{inr(s.subtotal)} + {inr(s.gst_total)}</td>
                                <td className="rf-td font-black text-slate-900">{inr(s.total)}</td>
                                <td className="rf-td"><span className="flex gap-1.5"><Badge value={s.payment_method} /><Badge value={s.payment_status} /></span></td>
                                <td className="rf-td"><Link href={`${base}/part-sales/${s.id}/invoice`} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-blue-700 hover:bg-blue-100"><Printer className="h-3.5 w-3.5" /> Invoice</Link></td>
                            </tr>))}</tbody>
                    </table></div>
                )}
                <Pagination paginator={sales} label="sales" />
            </div>
        </PanelLayout>
    );
}
