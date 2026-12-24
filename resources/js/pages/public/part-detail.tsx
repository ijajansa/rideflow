import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, BadgeCheck, MapPin, Minus, Phone, Plus, RotateCcw, ShieldCheck, ShoppingCart, Store, Truck } from 'lucide-react';
import { useState } from 'react';
import { CartDrawer, PartCard, PartImage, StockBadge } from '@/components/parts-shop-ui';
import PublicLayout from '@/layouts/public-layout';
import { addToCart } from '@/lib/parts-cart';
import { inr, titleCase } from '@/lib/format';
import type { DeliveryConfig, ShopPart } from '@/types';

export default function PartDetail({ part, related, delivery }: { part: ShopPart; related: ShopPart[]; delivery: DeliveryConfig }) {
    const [qty, setQty] = useState(1);
    const [drawer, setDrawer] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const soldOut = part.stock_qty <= 0;
    return (
        <PublicLayout>
            <Head title={`${part.name} — spare parts`} />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-8">
                <Link href="/parts" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline">
                    <ArrowLeft className="h-4 w-4" /> Back to parts shop
                </Link>
                <div className="mt-4 grid gap-6 lg:grid-cols-2">
                    <div className="rfx-card relative overflow-hidden">
                        <div className="aspect-[10/7]"><PartImage src={part.image_url} name={part.name} /></div>
                        <span className="absolute left-4 top-4 rounded-full bg-[#001233]/85 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">
                            {titleCase(part.category ?? 'other')}
                        </span>
                    </div>
                    <div className="rfx-card p-6">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <h1 className="text-2xl font-black tracking-tight text-[#001233] sm:text-3xl">{part.name}</h1>
                            <StockBadge part={part} />
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-slate-500">
                            {part.brand ? `${part.brand} · ` : ''}SKU {part.sku} · sold per {part.unit}
                        </p>
                        {part.compatible_vehicles && (
                            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-[13px] font-extrabold text-[#0047ab] ring-1 ring-blue-100">
                                <BadgeCheck className="h-4 w-4" /> Fits: {part.compatible_vehicles}
                            </p>
                        )}
                        {part.description && <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{part.description}</p>}
                        <div className="mt-5 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
                            <p className="text-3xl font-black tracking-tight text-[#001233]">{inr(part.price_incl_gst)}
                                <span className="ml-2 align-middle text-sm font-bold text-slate-400">incl. GST</span></p>
                            <p className="mt-1 text-sm font-semibold text-slate-500">
                                {inr(part.selling_price)} + {Number(part.gst_percent)}% GST ({inr(part.price_incl_gst - part.selling_price)}) per {part.unit}
                            </p>
                        </div>
                        <div className="mt-4 space-y-2 text-sm font-semibold text-slate-600">
                            <p className="flex items-center gap-2"><Store className="h-4 w-4 shrink-0 text-[#0047ab]" />
                                {part.store?.name}, {part.store?.city}{part.store?.address ? ` · ${part.store.address}` : ''}</p>
                            {part.store?.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-[#0047ab]" /> {part.store.phone}</p>}
                            <p className="flex items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-[#0047ab]" />
                                Free store pickup · delivery {inr(delivery.charge)}, free above {inr(delivery.free_above)}</p>
                            <p className="flex items-center gap-2"><RotateCcw className="h-4 w-4 shrink-0 text-[#0047ab]" />
                                Cancel free until the order is packed — stock is reserved for you at checkout</p>
                            <p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-[#0047ab]" />
                                GST invoice with full tax breakup on every order</p>
                        </div>
                        {soldOut ? (
                            <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3.5 text-sm font-bold text-red-700 ring-1 ring-red-100">
                                Out of stock at this store right now. Check the shop for the same part at another store.
                            </p>
                        ) : (
                            <div className="mt-6 flex flex-wrap items-stretch gap-2.5">
                                <span className="inline-flex items-center rounded-full ring-1 ring-slate-200">
                                    <button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-12 w-11 place-items-center rounded-l-full hover:bg-blue-50"><Minus className="h-4 w-4" /></button>
                                    <span className="w-8 text-center font-black">{qty}</span>
                                    <button aria-label="Increase quantity" onClick={() => setQty(Math.min(part.stock_qty, qty + 1))} className="grid h-12 w-11 place-items-center rounded-r-full hover:bg-blue-50"><Plus className="h-4 w-4" /></button>
                                </span>
                                <button onClick={() => {
                                    const r = addToCart(part, qty);
                                    setNotice(r === 'replaced' ? 'Your cart switched to this store — previous items were removed (one store per order).' : null);
                                    setDrawer(true);
                                }} className="rfx-btn rfx-btn-primary flex-1 !py-3">
                                    <ShoppingCart className="h-5 w-5" /> Add {qty} to cart · {inr(part.price_incl_gst * qty)}
                                </button>
                            </div>
                        )}
                        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                            <MapPin className="h-3.5 w-3.5" /> Guest cart — you only log in at checkout, like bike rental.
                        </p>
                    </div>
                </div>

                {related.length > 0 && (
                    <>
                        <h2 className="rfx-h2 mt-12">More from the shop</h2>
                        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {related.map((p) => (
                                <PartCard key={p.id} part={p} onAdded={(replaced) => {
                                    setNotice(replaced ? 'Your cart switched to this store — previous items were removed (one store per order).' : null);
                                    setDrawer(true);
                                }} />
                            ))}
                        </div>
                    </>
                )}
            </div>
            <CartDrawer open={drawer} onClose={() => setDrawer(false)} delivery={delivery} notice={notice} />
        </PublicLayout>
    );
}
