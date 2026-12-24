import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import { fmtDT, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, SparePart, StockMovement, Store, WorkshopStats } from '@/types';

interface Props {
    parts: Paginator<SparePart>; editing: SparePart | null; ledgerPart: SparePart | null;
    movements: Paginator<StockMovement> | null; filters: Record<string, string>;
    stores: Store[]; categories: string[]; stats: WorkshopStats; stockValue: number;
}

export default function PartsIndex({ parts, editing, ledgerPart, movements, filters, stores, categories, stats, stockValue }: Props) {
    const base = panelBase();
    const [showForm, setShowForm] = useState(!!editing);
    const [stockFor, setStockFor] = useState<SparePart | null>(null);
    const form = useForm({
        store_id: editing?.store_id ? String(editing.store_id) : stores[0] ? String(stores[0].id) : '',
        name: editing?.name ?? '', sku: editing?.sku ?? '', brand: editing?.brand ?? '',
        category: editing?.category ?? 'other', compatible_vehicles: editing?.compatible_vehicles ?? '',
        purchase_price: editing?.purchase_price ?? '', selling_price: editing?.selling_price ?? '',
        gst_percent: editing?.gst_percent ?? 18, opening_stock: '', low_stock_threshold: editing?.low_stock_threshold ?? 5,
        unit: editing?.unit ?? 'pc', is_active: editing?.is_active ?? true,
        description: editing?.description ?? '', image: null as File | null,
    });
    const stockIn = useForm({ qty: '', unit_cost: '', supplier: '', invoice_no: '' });
    const adjust = useForm({ qty_change: '', reason: '' });
    const apply = (patch: Record<string, string>) => router.get(`${base}/spare-parts`, { ...filters, ...patch }, { preserveScroll: true });
    const lowOnly = filters.low_stock === '1';

    return (
        <PanelLayout>
            <Head title="Spare Parts" />
            <PageHead title="Spare Parts" subtitle={`Catalogue per store · stock value at purchase price ${inr(stockValue)} · ${stats.low_stock_parts} low-stock part${stats.low_stock_parts === 1 ? '' : 's'}.`}
                action={<span className="flex gap-2">
                    <Link href={`${base}/part-orders`} className="rf-btn rf-btn-ghost">Part orders{stats.part_orders_placed ? ` (${stats.part_orders_placed} new)` : ''}</Link>
                    <Link href={`${base}/part-sales`} className="rf-btn rf-btn-ghost">Counter sale</Link>
                    <button onClick={() => setShowForm(!showForm)} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> Add part</button>
                </span>} />

            {stats.low_stock_parts > 0 && !lowOnly && (
                <button onClick={() => apply({ low_stock: '1' })} className="mb-5 flex w-full items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm font-bold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {stats.low_stock_parts} part{stats.low_stock_parts === 1 ? ' is' : 's are'} at or below the low-stock threshold — view the low-stock list →
                </button>
            )}

            {(showForm || editing) && (
                <form onSubmit={(e) => { e.preventDefault(); editing
                        ? form.post(`${base}/spare-parts/${editing.id}`, { forceFormData: true })
                        : form.post(`${base}/spare-parts`, { forceFormData: true, onSuccess: () => { form.reset(); setShowForm(false); } }); }}
                    className="rf-card mb-6 p-5">
                    <h2 className="font-black">{editing ? `Edit part — ${editing.sku}` : 'Add spare part'}</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Field label="Store" error={form.errors.store_id}>
                            <select className="rf-input" value={form.data.store_id} onChange={(e) => form.setData('store_id', e.target.value)} required>
                                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                            </select>
                        </Field>
                        <Field label="Part name" error={form.errors.name}><input className="rf-input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required /></Field>
                        <Field label="SKU (unique per store)" error={form.errors.sku}><input className="rf-input uppercase" value={form.data.sku} onChange={(e) => form.setData('sku', e.target.value)} required /></Field>
                        <Field label="Brand" error={form.errors.brand}><input className="rf-input" value={form.data.brand} onChange={(e) => form.setData('brand', e.target.value)} /></Field>
                        <Field label="Category" error={form.errors.category}>
                            <select className="rf-input" value={form.data.category} onChange={(e) => form.setData('category', e.target.value)}>
                                {categories.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                            </select>
                        </Field>
                        <Field label="Compatible vehicles" error={form.errors.compatible_vehicles}>
                            <input className="rf-input" value={form.data.compatible_vehicles} onChange={(e) => form.setData('compatible_vehicles', e.target.value)} placeholder="Activa, Jupiter, Access" />
                        </Field>
                        <Field label="Purchase price ₹" error={form.errors.purchase_price}><input type="number" min="0" step="0.01" className="rf-input" value={form.data.purchase_price} onChange={(e) => form.setData('purchase_price', e.target.value)} required /></Field>
                        <Field label="Selling price ₹ (ex-GST)" error={form.errors.selling_price}><input type="number" min="0" step="0.01" className="rf-input" value={form.data.selling_price} onChange={(e) => form.setData('selling_price', e.target.value)} required /></Field>
                        <Field label="GST %" error={form.errors.gst_percent}><input type="number" min="0" max="100" step="0.01" className="rf-input" value={form.data.gst_percent} onChange={(e) => form.setData('gst_percent', Number(e.target.value))} required /></Field>
                        {!editing && <Field label="Opening stock" error={form.errors.opening_stock}><input type="number" min="0" className="rf-input" value={form.data.opening_stock} onChange={(e) => form.setData('opening_stock', e.target.value)} /></Field>}
                        <Field label="Low-stock threshold" error={form.errors.low_stock_threshold}><input type="number" min="0" className="rf-input" value={form.data.low_stock_threshold} onChange={(e) => form.setData('low_stock_threshold', Number(e.target.value))} required /></Field>
                        <Field label="Unit" error={form.errors.unit}>
                            <select className="rf-input" value={form.data.unit} onChange={(e) => form.setData('unit', e.target.value)}>
                                {['pc', 'set', 'pair', 'kit', 'bottle', 'can', 'litre'].map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                        </Field>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Shop description (shown to customers)" error={form.errors.description}>
                            <textarea className="rf-input" rows={2} value={form.data.description}
                                onChange={(e) => form.setData('description', e.target.value)}
                                placeholder="Genuine-fit part, warranty, fitting support…" />
                        </Field>
                        <Field label={`Part photo for the shop${editing?.image_url ? ' (upload to replace)' : ''}`} error={form.errors.image}>
                            <span className="flex items-center gap-3">
                                {editing?.image_url && <img src={editing.image_url} alt={editing.name} className="h-12 w-16 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />}
                                <input type="file" accept="image/*" className="rf-input"
                                    onChange={(e) => form.setData('image', e.target.files?.[0] ?? null)} />
                            </span>
                        </Field>
                    </div>
                    <label className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-700">
                        <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} className="h-4 w-4 accent-[#0047ab]" />
                        Active — live in the customer parts shop when in stock
                    </label>
                    <div className="mt-4 flex gap-2">
                        <button disabled={form.processing} className="rf-btn rf-btn-han">{editing ? 'Save part' : 'Add part'}</button>
                        <Link href={`${base}/spare-parts`} className="rf-btn rf-btn-ghost">Cancel</Link>
                    </div>
                </form>
            )}

            {stockFor && (
                <div className="mb-6 grid gap-5 lg:grid-cols-2">
                    <form onSubmit={(e) => { e.preventDefault(); stockIn.post(`${base}/spare-parts/${stockFor.id}/stock-in`, { onSuccess: () => { stockIn.reset(); setStockFor(null); } }); }} className="rf-card p-5">
                        <h2 className="font-black">Stock-in purchase — {stockFor.name} ({stockFor.sku})</h2>
                        <p className="mt-1 text-sm font-semibold text-slate-500">Current stock {stockFor.stock_qty} {stockFor.unit} · {stockFor.store?.city}</p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            <Field label="Qty received" error={stockIn.errors.qty}><input type="number" min="1" className="rf-input" value={stockIn.data.qty} onChange={(e) => stockIn.setData('qty', e.target.value)} required /></Field>
                            <Field label="Cost per unit ₹" error={stockIn.errors.unit_cost}><input type="number" min="0" step="0.01" className="rf-input" value={stockIn.data.unit_cost} onChange={(e) => stockIn.setData('unit_cost', e.target.value)} required /></Field>
                            <Field label="Supplier" error={stockIn.errors.supplier}><input className="rf-input" value={stockIn.data.supplier} onChange={(e) => stockIn.setData('supplier', e.target.value)} /></Field>
                            <Field label="Invoice no" error={stockIn.errors.invoice_no}><input className="rf-input" value={stockIn.data.invoice_no} onChange={(e) => stockIn.setData('invoice_no', e.target.value)} /></Field>
                        </div>
                        <div className="mt-4 flex gap-2"><button disabled={stockIn.processing} className="rf-btn rf-btn-han">Save stock-in</button>
                            <button type="button" onClick={() => setStockFor(null)} className="rf-btn rf-btn-ghost">Close</button></div>
                    </form>
                    <form onSubmit={(e) => { e.preventDefault(); adjust.post(`${base}/spare-parts/${stockFor.id}/adjust`, { onSuccess: () => { adjust.reset(); setStockFor(null); } }); }} className="rf-card p-5">
                        <h2 className="font-black">Stock adjustment — {stockFor.name}</h2>
                        <p className="mt-1 text-sm font-semibold text-slate-500">Damage, loss or count correction. Reason is recorded in the ledger.</p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            <Field label="Qty change (+ / −)" error={adjust.errors.qty_change}><input type="number" className="rf-input" value={adjust.data.qty_change} onChange={(e) => adjust.setData('qty_change', e.target.value)} placeholder="-2" required /></Field>
                            <Field label="Reason" error={adjust.errors.reason}><input className="rf-input" value={adjust.data.reason} onChange={(e) => adjust.setData('reason', e.target.value)} placeholder="Damaged in storage" required /></Field>
                        </div>
                        <button disabled={adjust.processing} className="rf-btn rf-btn-dark mt-4">Save adjustment</button>
                    </form>
                </div>
            )}

            <div className="rf-card overflow-hidden">
                <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-4 py-3.5">
                    <label className="relative min-w-56 flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input defaultValue={filters.q ?? ''} placeholder="Name, SKU, brand, vehicle…"
                            onKeyDown={(e) => e.key === 'Enter' && apply({ q: (e.target as HTMLInputElement).value })} className="rf-input !pl-9" />
                    </label>
                    <select className="rf-input !w-auto" value={filters.store_id ?? ''} onChange={(e) => apply({ store_id: e.target.value })}>
                        <option value="">All stores</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.city}</option>)}
                    </select>
                    <select className="rf-input !w-auto" value={filters.category ?? ''} onChange={(e) => apply({ category: e.target.value })}>
                        <option value="">All categories</option>{categories.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                    </select>
                    <button onClick={() => apply({ low_stock: lowOnly ? '' : '1' })}
                        className={`rf-btn ${lowOnly ? 'rf-btn-han' : 'rf-btn-ghost'}`}>Low stock only</button>
                </div>
                {parts.data.length === 0 ? <Empty title="No parts found" text="Add parts to the catalogue or clear the filters." /> : (
                    <div className="rf-table-wrap"><table className="rf-table">
                        <thead><tr><th className="rf-th">Part</th><th className="rf-th">Store</th><th className="rf-th">Buy / Sell</th><th className="rf-th">GST</th><th className="rf-th">Stock</th><th className="rf-th" /></tr></thead>
                        <tbody>{parts.data.map((p) => (
                            <tr key={p.id} className={p.is_low_stock ? 'bg-amber-50/60' : ''}>
                                <td className="rf-td"><span className="flex items-center gap-3">
                                    {p.image_url
                                        ? <img src={p.image_url} alt={p.name} className="h-10 w-14 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" />
                                        : <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg bg-blue-50 text-[#0047ab]"><Package className="h-5 w-5" /></span>}
                                    <span><b className="text-slate-900">{p.name}</b>{!p.is_active && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-600">Hidden from shop</span>}
                                    <span className="block text-xs font-semibold text-slate-400">{p.sku} · {p.brand ?? ''} · {titleCase(p.category ?? '')}{p.compatible_vehicles ? ` · fits ${p.compatible_vehicles}` : ''}</span></span></span></td>
                                <td className="rf-td">{p.store?.city}<span className="block max-w-40 truncate text-xs font-semibold text-slate-400">{p.store?.name}</span></td>
                                <td className="rf-td whitespace-nowrap">{inr(p.purchase_price)} / <b className="text-[#0047ab]">{inr(p.selling_price)}</b></td>
                                <td className="rf-td">{Number(p.gst_percent)}%</td>
                                <td className="rf-td"><span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${p.is_low_stock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                                    {p.stock_qty} {p.unit}{p.is_low_stock ? ' · low' : ''}</span>
                                    <span className="block text-xs font-semibold text-slate-400">threshold {p.low_stock_threshold} · value {inr(p.stock_value ?? 0)}</span></td>
                                <td className="rf-td"><span className="flex flex-nowrap gap-1.5">
                                    <button onClick={() => { setStockFor(p); stockIn.setData('unit_cost', p.purchase_price); }} className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-blue-700 hover:bg-blue-100">Stock in</button>
                                    <Link href={`${base}/spare-parts?ledger=${p.id}`} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200">Ledger</Link>
                                    <Link href={`${base}/spare-parts?edit=${p.id}`} className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-blue-100 hover:text-blue-700" aria-label="Edit part"><Pencil className="h-4 w-4" /></Link>
                                    <button onClick={() => confirm(`Delete part ${p.sku}?`) && router.delete(`${base}/spare-parts/${p.id}`)} className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100" aria-label="Delete part"><Trash2 className="h-4 w-4" /></button>
                                </span></td>
                            </tr>))}</tbody>
                    </table></div>
                )}
                <Pagination paginator={parts} label="parts" />
            </div>

            {ledgerPart && movements && (
                <div className="rf-card mt-6 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
                        <h2 className="flex items-center gap-2 font-black"><Package className="h-5 w-5 text-blue-600" /> Stock ledger — {ledgerPart.name} ({ledgerPart.sku})</h2>
                        <span className="flex items-center gap-3 text-sm font-bold text-slate-600">Balance {ledgerPart.stock_qty} {ledgerPart.unit} · {ledgerPart.store?.city}
                            <Link href={`${base}/spare-parts`} className="text-blue-700 hover:underline">Close</Link></span>
                    </div>
                    <div className="rf-table-wrap mt-2"><table className="rf-table">
                        <thead><tr><th className="rf-th">When</th><th className="rf-th">Movement</th><th className="rf-th">Qty</th><th className="rf-th">Balance</th><th className="rf-th">Detail</th><th className="rf-th">By</th></tr></thead>
                        <tbody>{movements.data.map((m) => (
                            <tr key={m.id}>
                                <td className="rf-td whitespace-nowrap">{fmtDT(m.created_at)}</td>
                                <td className="rf-td"><Badge value={m.type} /></td>
                                <td className={`rf-td font-black ${m.qty_change >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{m.qty_change > 0 ? '+' : ''}{m.qty_change}</td>
                                <td className="rf-td font-bold">{m.qty_after}</td>
                                <td className="rf-td"><span className="font-semibold text-slate-700">{m.reason ?? '—'}</span>
                                    <span className="block text-xs font-semibold text-slate-400">
                                        {[m.supplier, m.invoice_no ? `Invoice ${m.invoice_no}` : null, m.unit_cost ? `cost ${inr(m.unit_cost)}` : null, m.reference].filter(Boolean).join(' · ')}</span></td>
                                <td className="rf-td">{m.creator?.name ?? '—'}</td>
                            </tr>))}</tbody>
                    </table></div>
                    <Pagination paginator={movements} label="movements" />
                </div>
            )}
        </PanelLayout>
    );
}
