import { Link } from '@inertiajs/react';
import { CheckCircle2, MapPin, Minus, Package, Plus, ShoppingCart, Store, Trash2, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { addToCart, cartCount, cartTotals, getCart, removeFromCart, updateCartQty, CART_EVENT, type CartLine } from '@/lib/parts-cart';
import { inr, titleCase } from '@/lib/format';
import type { DeliveryConfig, PartOrder, ShopPart } from '@/types';

export const ORDER_FLOW_PICKUP = ['placed', 'confirmed', 'packed', 'ready_for_pickup', 'delivered'];
export const ORDER_FLOW_DELIVERY = ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];
export const orderStatusLabel = (s: string) => titleCase(s);

export function useCart(): CartLine[] {
    const [lines, setLines] = useState<CartLine[]>([]);
    useEffect(() => {
        setLines(getCart());
        const on = (e: Event) => setLines((e as CustomEvent).detail ?? getCart());
        window.addEventListener(CART_EVENT, on);
        return () => window.removeEventListener(CART_EVENT, on);
    }, []);
    return lines;
}

export function PartImage({ src, name, className = 'h-full w-full object-cover' }: { src?: string | null; name: string; className?: string }) {
    if (src) return <img src={src} alt={name} className={className} loading="lazy" />;
    return (
        <span className="grid h-full w-full place-items-center bg-gradient-to-br from-[#00285e] to-[#0b6bcb] text-blue-200">
            <Package className="h-12 w-12" aria-label={name} />
        </span>
    );
}

export function StockBadge({ part }: { part: { stock_qty: number; is_low_stock?: boolean; unit: string } }) {
    if (part.stock_qty <= 0) return <span className="shrink-0 whitespace-nowrap rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-extrabold text-red-700">Out of stock</span>;
    if (part.is_low_stock || part.stock_qty <= 5)
        return <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">Only {part.stock_qty} left</span>;
    return <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">In stock · {part.stock_qty} {part.unit}</span>;
}

export function PartCard({ part, onAdded }: { part: ShopPart; onAdded?: (replaced: boolean) => void }) {
    const [qty, setQty] = useState(1);
    return (
        <article className="rfx-card rfx-card-hover flex flex-col overflow-hidden">
            <Link href={`/parts/${part.id}`} className="relative block aspect-[10/7] overflow-hidden bg-slate-100">
                <PartImage src={part.image_url} name={part.name} />
                <span className="absolute left-3 top-3 rounded-full bg-[#001233]/85 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white backdrop-blur">
                    {titleCase(part.category ?? 'other')}
                </span>
            </Link>
            <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                    <Link href={`/parts/${part.id}`} className="min-w-0 font-black leading-snug text-[#001233] hover:text-[#0047ab]">{part.name}</Link>
                    <StockBadge part={part} />
                </div>
                <p className="mt-1 text-[13px] font-semibold text-slate-500">
                    {part.brand ? `${part.brand} · ` : ''}{part.sku}
                    {part.compatible_vehicles ? <span className="block truncate">Fits: {part.compatible_vehicles}</span> : null}
                </p>
                <p className="mt-1.5 flex min-w-0 items-center gap-1 text-[13px] font-bold text-slate-500">
                    <Store className="h-3.5 w-3.5 shrink-0 text-[#0047ab]" />
                    <span className="truncate">{part.store?.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-slate-400"><MapPin className="h-3.5 w-3.5" />{part.store?.city}</span>
                </p>
                <div className="mt-auto pt-3">
                    <p className="text-xl font-black tracking-tight text-[#001233]">
                        {inr(part.price_incl_gst)}
                        <span className="ml-1.5 align-middle text-xs font-bold text-slate-400">
                            incl. {Number(part.gst_percent)}% GST · {inr(part.selling_price)} + tax
                        </span>
                    </p>
                    <div className="mt-3 flex items-stretch gap-2">
                        <span className="inline-flex items-center rounded-full ring-1 ring-slate-200">
                            <button type="button" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}
                                className="grid h-10 w-9 place-items-center rounded-l-full text-slate-600 hover:bg-blue-50"><Minus className="h-4 w-4" /></button>
                            <span className="w-7 text-center text-sm font-black">{qty}</span>
                            <button type="button" aria-label="Increase quantity" onClick={() => setQty(Math.min(part.stock_qty, qty + 1))}
                                className="grid h-10 w-9 place-items-center rounded-r-full text-slate-600 hover:bg-blue-50"><Plus className="h-4 w-4" /></button>
                        </span>
                        <button type="button"
                            onClick={() => onAdded?.(addToCart(part, qty) === 'replaced')}
                            className="rfx-btn rfx-btn-primary flex-1 !px-3 !py-2.5 text-sm">
                            <ShoppingCart className="h-4 w-4" /> Add to cart
                        </button>
                    </div>
                </div>
            </div>
        </article>
    );
}

/** Slide-over cart drawer shown after adding a part (full cart page also exists). */
export function CartDrawer({ open, onClose, delivery, notice }: {
    open: boolean; onClose: () => void; delivery: DeliveryConfig; notice?: string | null;
}) {
    const lines = useCart();
    if (!open) return null;
    const totals = cartTotals(lines, 'pickup', delivery);
    return (
        <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-label="Your cart">
            <div className="absolute inset-0 bg-[#001233]/60 backdrop-blur-[2px]" onClick={onClose} />
            <aside className="absolute inset-y-0 right-0 flex w-[min(400px,92vw)] flex-col bg-white shadow-2xl">
                <div className="rf-han-gradient flex items-center gap-2.5 px-5 py-4 text-white">
                    <ShoppingCart className="h-5 w-5" />
                    <h2 className="flex-1 text-lg font-black">Your cart {lines.length ? `(${cartCount(lines)})` : ''}</h2>
                    <button onClick={onClose} aria-label="Close cart" className="rounded-lg p-1.5 text-blue-200 hover:bg-white/15 hover:text-white"><X className="h-5 w-5" /></button>
                </div>
                {notice && <p className="bg-amber-50 px-5 py-3 text-[13px] font-bold text-amber-900">{notice}</p>}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                    {lines.length === 0 ? (
                        <p className="py-10 text-center text-sm font-semibold text-slate-500">Your cart is empty.<br />Add a spare part to get started.</p>
                    ) : (
                        <>
                            <p className="mb-3 flex items-center gap-1.5 text-[13px] font-extrabold text-slate-600">
                                <Store className="h-4 w-4 text-[#0047ab]" /> {lines[0].store_name}, {lines[0].store_city}
                            </p>
                            <ul className="space-y-3">
                                {lines.map((l) => (
                                    <li key={l.part_id} className="flex gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
                                        <span className="h-14 w-16 shrink-0 overflow-hidden rounded-xl"><PartImage src={l.image_url} name={l.name} /></span>
                                        <span className="min-w-0 flex-1">
                                            <b className="block truncate text-sm text-slate-900">{l.name}</b>
                                            <span className="text-xs font-semibold text-slate-500">{inr(l.price_incl_gst)} incl. GST · stock {l.stock_qty}</span>
                                            <span className="mt-1.5 flex items-center gap-2">
                                                <span className="inline-flex items-center rounded-full bg-white ring-1 ring-slate-200">
                                                    <button aria-label="Decrease" onClick={() => updateCartQty(l.part_id, l.qty - 1)} className="grid h-7 w-7 place-items-center"><Minus className="h-3.5 w-3.5" /></button>
                                                    <span className="w-6 text-center text-[13px] font-black">{l.qty}</span>
                                                    <button aria-label="Increase" onClick={() => updateCartQty(l.part_id, l.qty + 1)} className="grid h-7 w-7 place-items-center"><Plus className="h-3.5 w-3.5" /></button>
                                                </span>
                                                <b className="text-sm text-[#001233]">{inr(l.price_incl_gst * l.qty)}</b>
                                                <button aria-label={`Remove ${l.name}`} onClick={() => removeFromCart(l.part_id)} className="ml-auto text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                                            </span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
                {lines.length > 0 && (
                    <div className="border-t border-slate-100 px-5 py-4">
                        <dl className="space-y-1.5 text-sm">
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Items (ex-GST)</dt><dd className="font-bold">{inr(totals.subtotal)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">GST</dt><dd className="font-bold">{inr(totals.gst)}</dd></div>
                            <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-base">
                                <dt className="font-black text-[#001233]">Items total</dt><dd className="font-black text-[#0047ab]">{inr(totals.itemsTotal)}</dd>
                            </div>
                        </dl>
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                            <Truck className="h-3.5 w-3.5 text-[#0047ab]" />
                            Pickup free · delivery {inr(delivery.charge)}, free above {inr(delivery.free_above)}
                        </p>
                        <div className="mt-3.5 flex gap-2">
                            <Link href="/parts/cart" className="rfx-btn rfx-btn-outline flex-1 !py-3">View cart</Link>
                            <Link href="/parts/checkout" className="rfx-btn rfx-btn-primary flex-1 !py-3">Checkout</Link>
                        </div>
                    </div>
                )}
            </aside>
        </div>
    );
}

/** Horizontal tracking timeline for a parts order. */
export function OrderTimeline({ order }: { order: PartOrder }) {
    if (order.status === 'cancelled') {
        return <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
            This order was cancelled{order.cancel_reason ? ` — ${order.cancel_reason}` : ''} Stock was released
            {order.payment_status === 'refunded' ? ' and the payment refunded' : ''}.
        </div>;
    }
    const flow = order.fulfillment === 'delivery' ? ORDER_FLOW_DELIVERY : ORDER_FLOW_PICKUP;
    const current = flow.indexOf(order.status);
    return (
        <div className="overflow-x-auto pb-1">
            <ol className="flex min-w-[560px] items-start">
                {flow.map((step, i) => (
                    <li key={step} className="relative flex-1 text-center">
                        {i > 0 && <span className={`absolute left-[-50%] top-4 h-1 w-full rounded ${i <= current ? 'bg-[#0047ab]' : 'bg-slate-200'}`} />}
                        <span className={`relative z-10 mx-auto grid h-8 w-8 place-items-center rounded-full text-xs font-black ring-4 ring-white ${i < current ? 'bg-[#0047ab] text-white' : i === current ? 'bg-[#2e86ff] text-white shadow-[0_0_0_5px_rgba(46,134,255,.25)]' : 'bg-slate-200 text-slate-500'}`}>
                            {i < current ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                        </span>
                        <span className={`mt-1.5 block px-1 text-[11px] font-extrabold leading-tight ${i === current ? 'text-[#0047ab]' : 'text-slate-500'}`}>{orderStatusLabel(step)}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

export function OrderTotals({ order }: { order: PartOrder }) {
    return (
        <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Items (ex-GST)</dt><dd className="font-bold">{inr(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="font-semibold text-slate-500">GST</dt><dd className="font-bold">{inr(order.gst_total)}</dd></div>
            <div className="flex justify-between">
                <dt className="font-semibold text-slate-500">{order.fulfillment === 'delivery' ? 'Delivery' : 'Store pickup'}</dt>
                <dd className="font-bold">{Number(order.delivery_charge) > 0 ? inr(order.delivery_charge) : 'Free'}</dd>
            </div>
            <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-base">
                <dt className="font-black text-[#001233]">Grand total</dt><dd className="font-black text-[#0047ab]">{inr(order.total)}</dd>
            </div>
            <p className="pt-1 text-[13px] font-semibold text-slate-500">
                Payment: {titleCase(order.payment_method)} · <b className={order.payment_status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}>{titleCase(order.payment_status)}</b>
                {order.payment_reference ? ` · ${order.payment_reference}` : ''}
            </p>
        </dl>
    );
}
