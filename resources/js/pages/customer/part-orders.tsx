import { Head, Link, router } from '@inertiajs/react';
import { Package, Printer, RotateCcw, ShoppingCart, Store, Truck } from 'lucide-react';
import { useState } from 'react';
import { OrderTimeline, PartImage } from '@/components/parts-shop-ui';
import { Badge, Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { lineFromPart, setCart } from '@/lib/parts-cart';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, PartOrder, ShopPart } from '@/types';
import { CustomerHead, CustomerTabs, fmtDT } from './shared';

const TABS = ['all', 'placed', 'confirmed', 'packed', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'];

export async function reorder(orderId: number): Promise<string> {
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
    const res = await fetch(`/my/part-orders/${orderId}/reorder`, {
        method: 'POST', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
    });
    if (!res.ok) return 'Could not reorder right now — please try from the shop.';
    const data = await res.json() as { lines: { part: ShopPart; qty: number }[]; skipped: string[] };
    if (!data.lines.length) return 'None of those parts are in stock right now.';
    setCart(data.lines.map((l) => lineFromPart(l.part, l.qty)));
    router.get('/parts/cart');
    return data.skipped.length ? `Skipped (out of stock): ${data.skipped.join(', ')}` : '';
}

export default function PartOrders({ orders, status, counts }: {
    orders: Paginator<PartOrder>; status: string; counts: Record<string, number>;
}) {
    const [msg, setMsg] = useState<string | null>(null);
    return (
        <PublicLayout>
            <Head title="My part orders" />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-10">
                <CustomerTabs active="/my/part-orders" />
                <CustomerHead title="My part orders" subtitle="Spare-parts orders from RideFlow stores, newest first — track, cancel before packing, print GST invoices or reorder in one tap." />
                <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                    {TABS.map((t) => (
                        <Link key={t} href={`/my/part-orders${t === 'all' ? '' : `?status=${t}`}`}
                            className={`rfx-chip ${status === t ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                            {t === 'all' ? 'All orders' : titleCase(t)}
                            {t !== 'all' && counts[t] ? <span className="rounded-full bg-blue-100 px-1.5 text-[11px] font-black text-[#0047ab]">{counts[t]}</span> : null}
                        </Link>
                    ))}
                    <Link href="/parts" className="rfx-chip bg-amber-400 font-extrabold text-amber-950 hover:bg-amber-300">
                        <ShoppingCart className="h-4 w-4" /> Shop parts
                    </Link>
                </div>
                {msg && <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900 ring-1 ring-amber-100">{msg}</p>}
                {orders.data.length === 0 ? (
                    <div className="rfx-card">
                        <Empty title="No part orders yet" text="Order genuine spare parts online and pick them up free from the store, or get them delivered." />
                        <p className="pb-8 text-center"><Link href="/parts" className="rfx-btn rfx-btn-primary"><Package className="h-4 w-4" /> Browse spare parts</Link></p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {orders.data.map((o) => (
                            <article key={o.id} className="rfx-card p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <Link href={`/my/part-orders/${o.id}`} className="font-mono text-base font-black tracking-wide text-[#001233] hover:text-[#0047ab]">{o.order_code}</Link>
                                        <p className="mt-0.5 text-[13px] font-semibold text-slate-500">
                                            {fmtDT(o.created_at)} · {o.fulfillment === 'delivery' ? 'Home delivery' : 'Store pickup'}
                                        </p>
                                        <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-600">
                                            {o.fulfillment === 'delivery' ? <Truck className="h-4 w-4 text-[#0047ab]" /> : <Store className="h-4 w-4 text-[#0047ab]" />}
                                            {o.store?.name}, {o.store?.city}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <Badge value={o.status} />
                                        <p className="mt-1.5 text-lg font-black text-[#001233]">{inr(o.total)}
                                            <span className="ml-1.5 text-xs font-bold text-slate-400">{titleCase(o.payment_method)} · {titleCase(o.payment_status)}</span></p>
                                    </div>
                                </div>
                                <ul className="mt-4 flex flex-wrap gap-2">
                                    {(o.items ?? []).map((i) => (
                                        <li key={i.id} className="flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-1 pr-3 ring-1 ring-slate-100">
                                            <span className="h-7 w-9 overflow-hidden rounded-full"><PartImage src={i.image_url} name={i.name_snapshot} /></span>
                                            <span className="text-[13px] font-bold text-slate-700">{i.name_snapshot} × {i.qty}</span>
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-4"><OrderTimeline order={o} /></div>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <Link href={`/my/part-orders/${o.id}`} className="rfx-btn rfx-btn-primary !px-4 !py-2 text-sm">Track order</Link>
                                    <a href={`/part-orders/${o.id}/invoice`} className="rfx-btn rfx-btn-outline !px-4 !py-2 text-sm"><Printer className="h-4 w-4" /> GST invoice</a>
                                    <button onClick={async () => setMsg(await reorder(o.id) || null)} className="rfx-btn rfx-btn-outline !px-4 !py-2 text-sm">
                                        <RotateCcw className="h-4 w-4" /> Reorder
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={orders} label="orders" /></div>
            </div>
        </PublicLayout>
    );
}
