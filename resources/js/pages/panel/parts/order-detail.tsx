import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, MapPin, Phone, Printer, Store, Truck } from 'lucide-react';
import { useState } from 'react';
import { OrderTimeline, OrderTotals, PartImage } from '@/components/parts-shop-ui';
import { Badge, PageHead } from '@/components/rideflow-ui';
import { fmtDT } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { PartOrder } from '@/types';

const NEXT_LABEL: Record<string, string> = {
    confirmed: 'Confirm order', packed: 'Mark packed', ready_for_pickup: 'Ready for pickup',
    out_for_delivery: 'Dispatch — out for delivery', delivered: 'Mark delivered', cancelled: 'Cancel order',
};

export default function PartOrderDetail({ order: o, base }: { order: PartOrder; base: string }) {
    const [note, setNote] = useState('');
    const act = (status: string) => {
        if (status === 'cancelled' && !confirm(`Cancel order ${o.order_code}? Stock goes back and paid orders are refunded.`)) return;
        router.post(`${base}/part-orders/${o.id}/transition`, { status, note: note || null }, { preserveScroll: true });
    };
    return (
        <PanelLayout>
            <Head title={`Part order ${o.order_code}`} />
            <Link href={`${base}/part-orders`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline">
                <ArrowLeft className="h-4 w-4" /> All part orders
            </Link>
            <PageHead title={o.order_code}
                subtitle={`${fmtDT(o.created_at)} · ${o.fulfillment === 'delivery' ? 'Home delivery' : 'Store pickup'} · ${o.store?.name}, ${o.store?.city}`}
                action={<a href={`/part-orders/${o.id}/invoice`} className="rf-btn rf-btn-ghost"><Printer className="h-4 w-4" /> GST invoice</a>} />
            <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
                <div className="space-y-5">
                    <section className="rf-card p-6">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-black">Order tracking</h2>
                            <span className="flex gap-1.5"><Badge value={o.status} /><Badge value={o.payment_status} /></span>
                        </div>
                        <OrderTimeline order={o} />
                        <ol className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                            {[...(o.events ?? [])].reverse().map((e) => (
                                <li key={e.id} className="flex gap-3 text-sm">
                                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-[#0047ab] ring-1 ring-blue-100">
                                        <CheckCircle2 className="h-4 w-4" />
                                    </span>
                                    <span>
                                        <b className="text-slate-900">{titleCase(e.status)}</b>
                                        <span className="font-semibold text-slate-400"> · {fmtDT(e.created_at)}{e.creator ? ` · ${e.creator.name}` : ''}</span>
                                        {e.note && <span className="block font-medium text-slate-500">{e.note}</span>}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </section>
                    <section className="rf-card overflow-hidden">
                        <h2 className="px-6 pt-5 font-black">Parts</h2>
                        <ul className="mt-3 divide-y divide-slate-100">
                            {(o.items ?? []).map((i) => (
                                <li key={i.id} className="flex items-center gap-4 px-6 py-4">
                                    <span className="h-14 w-[72px] shrink-0 overflow-hidden rounded-xl"><PartImage src={i.image_url} name={i.name_snapshot} /></span>
                                    <span className="min-w-0 flex-1">
                                        <b className="block text-slate-900">{i.name_snapshot}</b>
                                        <span className="text-[13px] font-semibold text-slate-500">
                                            {i.brand_snapshot ? `${i.brand_snapshot} · ` : ''}{i.sku_snapshot} · {inr(i.unit_price)} + {Number(i.gst_percent)}% GST × {i.qty} · stock reserved
                                        </span>
                                    </span>
                                    <span className="text-right">
                                        <b className="block text-slate-900">{inr(i.line_total)}</b>
                                        <span className="text-xs font-semibold text-slate-400">GST {inr(i.line_gst)}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <div className="border-t border-slate-100 px-6 py-5"><OrderTotals order={o} /></div>
                    </section>
                </div>
                <aside className="space-y-5">
                    <section className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black">
                            {o.fulfillment === 'delivery' ? <Truck className="h-5 w-5 text-[#0047ab]" /> : <Store className="h-5 w-5 text-[#0047ab]" />}
                            Customer
                        </h2>
                        <p className="mt-2.5 text-sm font-semibold leading-relaxed text-slate-600">
                            <b className="text-slate-900">{o.customer_name}</b><br />
                            {o.customer_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-[#0047ab]" /> {o.customer_phone}<br /></span>}
                            {o.customer_email}
                        </p>
                        {o.fulfillment === 'delivery' ? (
                            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-semibold leading-relaxed text-slate-600">
                                <MapPin className="mr-1 inline h-4 w-4 text-[#0047ab]" />
                                {o.delivery_address}, {o.delivery_city} {o.delivery_pincode}
                            </p>
                        ) : (
                            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600">
                                Pickup from {o.store?.name}{o.store?.address ? ` · ${o.store.address}` : ''}
                            </p>
                        )}
                        {o.notes && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] font-bold text-amber-900">Customer note: {o.notes}</p>}
                    </section>
                    <section className="rf-card p-6">
                        <h2 className="font-black">Next step</h2>
                        {o.next_statuses.length === 0 ? (
                            <p className="mt-2 text-sm font-semibold text-slate-500">
                                {o.status === 'delivered' ? 'Order completed — payment settled at hand-over.' : 'Order closed.'}
                            </p>
                        ) : (
                            <>
                                <input className="rf-input mt-3" placeholder="Note for customer (optional)" value={note}
                                    onChange={(e) => setNote(e.target.value)} />
                                <div className="mt-3 space-y-2.5">
                                    {o.next_statuses.filter((s) => s !== 'cancelled').map((s) => (
                                        <button key={s} onClick={() => act(s)} className="rf-btn rf-btn-han w-full !py-3">{NEXT_LABEL[s] ?? titleCase(s)}</button>
                                    ))}
                                    {o.can_cancel && (
                                        <button onClick={() => act('cancelled')} className="rf-btn rf-btn-danger w-full !py-3">Cancel order (restock)</button>
                                    )}
                                </div>
                                <p className="mt-3 text-xs font-semibold leading-relaxed text-slate-400">
                                    Customer is notified in-app + email at every step. Cancel is allowed until packed;
                                    paid orders are marked refunded and stock returns to the shelf.
                                </p>
                            </>
                        )}
                    </section>
                </aside>
            </div>
        </PanelLayout>
    );
}
