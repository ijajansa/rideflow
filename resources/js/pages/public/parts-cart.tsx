import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Minus, Plus, ShoppingCart, Store, Trash2, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PartImage, useCart } from '@/components/parts-shop-ui';
import { Empty } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { cartTotals, lineFromPart, removeFromCart, setCart, updateCartQty } from '@/lib/parts-cart';
import { inr } from '@/lib/format';
import type { DeliveryConfig, ShopPart } from '@/types';

export default function PartsCart({ delivery }: { delivery: DeliveryConfig }) {
    const lines = useCart();
    const [warnings, setWarnings] = useState<string[]>([]);
    const totals = cartTotals(lines, 'pickup', delivery);

    // Refresh price/stock from the server so the cart never lies.
    useEffect(() => {
        if (!lines.length) { setWarnings([]); return; }
        let cancelled = false;
        fetch('/parts/cart/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json',
                'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '' },
            body: JSON.stringify({ items: lines.map((l) => ({ spare_part_id: l.part_id, qty: l.qty })) }),
        }).then((r) => (r.ok ? r.json() : null)).then((data) => {
            if (cancelled || !data) return;
            const warns: string[] = [];
            const next = lines.flatMap((l) => {
                const row = data.lines.find((x: { spare_part_id: number }) => x.spare_part_id === l.part_id);
                if (!row?.available) { warns.push(`${l.name} is no longer available and was removed.`); return []; }
                const part = row.part as ShopPart;
                if (!row.enough_stock) warns.push(`Only ${part.stock_qty} × ${l.name} in stock — quantity adjusted.`);
                return [lineFromPart(part, Math.min(l.qty, part.stock_qty))];
            });
            setWarnings(warns);
            if (JSON.stringify(next) !== JSON.stringify(lines)) setCart(next);
        }).catch(() => { /* offline — server re-checks at checkout */ });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lines.map((l) => `${l.part_id}:${l.qty}`).join(',')]);

    return (
        <PublicLayout>
            <Head title="Your parts cart" />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-10">
                <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]"><ShoppingCart className="h-3.5 w-3.5" /> Parts shop</p>
                <h1 className="mt-3 text-3xl font-black tracking-tight text-[#001233] sm:text-4xl">Your cart</h1>
                {lines.length === 0 ? (
                    <div className="rfx-card mt-6">
                        <Empty title="Your cart is empty" text="Browse genuine spare parts from RideFlow stores — brake pads, oils, filters, batteries and more." />
                        <p className="pb-8 text-center"><Link href="/parts" className="rfx-btn rfx-btn-primary">Browse spare parts</Link></p>
                    </div>
                ) : (
                    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
                        <div>
                            {warnings.map((w) => (
                                <p key={w} className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
                                    <AlertTriangle className="h-4 w-4 shrink-0" /> {w}
                                </p>
                            ))}
                            <p className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-600">
                                <Store className="h-4 w-4 text-[#0047ab]" /> {lines[0].store_name}, {lines[0].store_city}
                                <span className="font-semibold text-slate-400">· one store per order</span>
                            </p>
                            <ul className="space-y-3">
                                {lines.map((l) => (
                                    <li key={l.part_id} className="rfx-card flex gap-4 p-4">
                                        <Link href={`/parts/${l.part_id}`} className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-32">
                                            <PartImage src={l.image_url} name={l.name} />
                                        </Link>
                                        <div className="min-w-0 flex-1">
                                            <Link href={`/parts/${l.part_id}`} className="font-black text-[#001233] hover:text-[#0047ab]">{l.name}</Link>
                                            <p className="mt-0.5 text-[13px] font-semibold text-slate-500">
                                                {l.brand ? `${l.brand} · ` : ''}{l.sku}{l.compatible_vehicles ? ` · Fits ${l.compatible_vehicles}` : ''}
                                            </p>
                                            <p className="mt-1 text-sm font-bold text-slate-600">
                                                {inr(l.price_incl_gst)} incl. {Number(l.gst_percent)}% GST
                                                <span className="font-semibold text-slate-400"> · {l.stock_qty} in stock</span>
                                            </p>
                                            <div className="mt-2.5 flex flex-wrap items-center gap-3">
                                                <span className="inline-flex items-center rounded-full ring-1 ring-slate-200">
                                                    <button aria-label="Decrease" onClick={() => updateCartQty(l.part_id, l.qty - 1)} className="grid h-9 w-9 place-items-center rounded-l-full hover:bg-blue-50"><Minus className="h-4 w-4" /></button>
                                                    <span className="w-7 text-center text-sm font-black">{l.qty}</span>
                                                    <button aria-label="Increase" onClick={() => updateCartQty(l.part_id, l.qty + 1)} className="grid h-9 w-9 place-items-center rounded-r-full hover:bg-blue-50"><Plus className="h-4 w-4" /></button>
                                                </span>
                                                <b className="text-[#001233]">{inr(l.price_incl_gst * l.qty)}</b>
                                                <button onClick={() => removeFromCart(l.part_id)} className="ml-auto inline-flex items-center gap-1 text-sm font-extrabold text-red-600 hover:underline">
                                                    <Trash2 className="h-4 w-4" /> Remove
                                                </button>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            <Link href="/parts" className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline">
                                <ArrowLeft className="h-4 w-4" /> Continue shopping
                            </Link>
                        </div>
                        <aside className="rfx-card p-6">
                            <h2 className="text-lg font-black text-[#001233]">Order summary</h2>
                            <dl className="mt-4 space-y-2 text-sm">
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Items (ex-GST)</dt><dd className="font-bold">{inr(totals.subtotal)}</dd></div>
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">GST</dt><dd className="font-bold">{inr(totals.gst)}</dd></div>
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Store pickup</dt><dd className="font-bold text-emerald-600">Free</dd></div>
                                <div className="flex justify-between border-t border-dashed border-slate-200 pt-2.5 text-base">
                                    <dt className="font-black text-[#001233]">Items total</dt><dd className="font-black text-[#0047ab]">{inr(totals.itemsTotal)}</dd>
                                </div>
                            </dl>
                            <p className="mt-3 flex items-start gap-1.5 text-[13px] font-semibold leading-relaxed text-slate-500">
                                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#0047ab]" />
                                Prefer delivery? {inr(delivery.charge)} at checkout, free when items reach {inr(delivery.free_above)}
                                {totals.itemsTotal < delivery.free_above ? <> — add {inr(delivery.free_above - totals.itemsTotal)} more for free delivery.</> : ' — your cart already qualifies.'}
                            </p>
                            <Link href="/parts/checkout" className="rfx-btn rfx-btn-primary mt-5 w-full !py-3.5">Proceed to checkout</Link>
                            <p className="mt-2.5 text-center text-xs font-semibold text-slate-400">Guest cart — log in only to place the order. Stock is reserved at checkout.</p>
                        </aside>
                    </div>
                )}
            </div>
        </PublicLayout>
    );
}
