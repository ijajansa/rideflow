import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, MapPin, PackageCheck, Phone, Printer, RotateCcw, Store, Truck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { OrderTimeline, OrderTotals, PartImage } from '@/components/parts-shop-ui';
import { Badge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { PartOrder, PartOrderSuccess, SharedProps } from '@/types';
import { reorder } from './part-orders';
import { CustomerHead, CustomerTabs, fmtDT } from './shared';

export default function PartOrderDetail({ order: o }: { order: PartOrder }) {
    const [msg, setMsg] = useState<string | null>(null);
    const [cancelling, setCancelling] = useState(false);
    return (
        <PublicLayout>
            <Head title={`Part order ${o.order_code}`} />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-10">
                <CustomerTabs active="/my/part-orders" />
                <Link href="/my/part-orders" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline">
                    <ArrowLeft className="h-4 w-4" /> All part orders
                </Link>
                <div className="mt-3">
                    <CustomerHead title={o.order_code}
                        subtitle={`${fmtDT(o.created_at)} · ${o.fulfillment === 'delivery' ? 'Home delivery' : 'Store pickup'} · ${o.store?.name}, ${o.store?.city}`} />
                </div>
                {msg && <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900 ring-1 ring-amber-100">{msg}</p>}
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
                    <div className="space-y-5">
                        <section className="rfx-card p-6">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="font-black text-[#001233]">Order tracking</h2>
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
                                            <span className="font-semibold text-slate-400"> · {fmtDT(e.created_at)}</span>
                                            {e.note && <span className="block font-medium text-slate-500">{e.note}</span>}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </section>
                        <section className="rfx-card overflow-hidden">
                            <h2 className="px-6 pt-5 font-black text-[#001233]">Parts in this order</h2>
                            <ul className="mt-3 divide-y divide-slate-100">
                                {(o.items ?? []).map((i) => (
                                    <li key={i.id} className="flex items-center gap-4 px-6 py-4">
                                        <span className="h-14 w-[72px] shrink-0 overflow-hidden rounded-xl">
                                            {i.spare_part_id
                                                ? <Link href={`/parts/${i.spare_part_id}`}><PartImage src={i.image_url} name={i.name_snapshot} /></Link>
                                                : <PartImage src={i.image_url} name={i.name_snapshot} />}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <b className="block text-slate-900">{i.name_snapshot}</b>
                                            <span className="text-[13px] font-semibold text-slate-500">
                                                {i.brand_snapshot ? `${i.brand_snapshot} · ` : ''}{i.sku_snapshot} · {inr(i.unit_price)} + {Number(i.gst_percent)}% GST × {i.qty}
                                            </span>
                                        </span>
                                        <span className="text-right">
                                            <b className="block text-[#001233]">{inr(i.line_total)}</b>
                                            <span className="text-xs font-semibold text-slate-400">GST {inr(i.line_gst)}</span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <div className="border-t border-slate-100 px-6 py-5"><OrderTotals order={o} /></div>
                        </section>
                    </div>
                    <aside className="space-y-5">
                        <section className="rfx-card p-6">
                            <h2 className="flex items-center gap-2 font-black text-[#001233]">
                                {o.fulfillment === 'delivery' ? <Truck className="h-5 w-5 text-[#0047ab]" /> : <Store className="h-5 w-5 text-[#0047ab]" />}
                                {o.fulfillment === 'delivery' ? 'Delivery to' : 'Pickup from'}
                            </h2>
                            {o.fulfillment === 'delivery' ? (
                                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-slate-600">
                                    {o.customer_name}<br />{o.delivery_address}<br />{o.delivery_city} {o.delivery_pincode}
                                    {o.customer_phone && <><br />{o.customer_phone}</>}
                                </p>
                            ) : (
                                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-slate-600">
                                    {o.store?.name}<br />
                                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#0047ab]" /> {o.store?.address ?? o.store?.city}</span>
                                    {o.store?.phone && <><br /><span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-[#0047ab]" /> {o.store.phone}</span></>}
                                </p>
                            )}
                            {o.notes && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[13px] font-semibold text-slate-500">Your note: {o.notes}</p>}
                        </section>
                        <section className="rfx-card space-y-2.5 p-6">
                            <a href={`/part-orders/${o.id}/invoice`} className="rfx-btn rfx-btn-primary w-full !py-3"><Printer className="h-4 w-4" /> Print GST invoice</a>
                            <button onClick={async () => setMsg(await reorder(o.id) || null)} className="rfx-btn rfx-btn-outline w-full !py-3">
                                <RotateCcw className="h-4 w-4" /> Reorder these parts
                            </button>
                            {o.can_cancel && !cancelling && (
                                <button onClick={() => setCancelling(true)} className="rfx-btn w-full !py-3 text-red-600 ring-1 ring-red-200 hover:bg-red-50">
                                    <XCircle className="h-4 w-4" /> Cancel order
                                </button>
                            )}
                            {o.can_cancel && cancelling && (
                                <div className="rounded-2xl bg-red-50 p-4 ring-1 ring-red-100">
                                    <p className="text-sm font-bold text-red-800">Cancel this order?</p>
                                    <p className="mt-1 text-[13px] font-semibold leading-relaxed text-red-700">
                                        Free until packed. Stock goes back to the store
                                        {o.payment_status === 'paid' ? ' and your payment is refunded.' : '.'}
                                    </p>
                                    <div className="mt-3 flex gap-2">
                                        <button onClick={() => router.post(`/my/part-orders/${o.id}/cancel`, {}, { preserveScroll: true })}
                                            className="rfx-btn flex-1 bg-red-600 !py-2.5 text-sm text-white hover:bg-red-700">Yes, cancel</button>
                                        <button onClick={() => setCancelling(false)} className="rfx-btn rfx-btn-outline flex-1 !py-2.5 text-sm">Keep order</button>
                                    </div>
                                </div>
                            )}
                            {!o.can_cancel && o.status !== 'cancelled' && o.status !== 'delivered' && (
                                <p className="text-center text-xs font-semibold leading-relaxed text-slate-400">
                                    Already packed — call the store if you need a change.
                                </p>
                            )}
                        </section>
                    </aside>
                </div>
            </div>
            <OrderSuccessPopup orderId={o.id} />
        </PublicLayout>
    );
}

/** Success popup right after checkout, mirroring the booking success popup. */
function OrderSuccessPopup({ orderId }: { orderId: number }) {
    const { partOrderSuccess } = usePage<SharedProps>().props;
    const [open, setOpen] = useState(true);
    const success: PartOrderSuccess | null | undefined = partOrderSuccess;
    if (!open || !success || success.order_id !== orderId) return null;
    const steps = [
        [Store, 'Store confirmation', `${success.store}, ${success.city} will confirm and pack your ${success.items_count} part${success.items_count === 1 ? '' : 's'}. Stock is already reserved for you.`],
        [PackageCheck, success.fulfillment === 'delivery' ? 'Packed & delivered' : 'Ready for pickup',
            success.fulfillment === 'delivery' ? 'Track packing and delivery live on this page.' : 'We will notify you when it is ready — carry this order code to the store.'],
        [CheckCircle2, success.payment_status === 'paid' ? 'Payment done' : 'Pay at hand-over',
            success.payment_status === 'paid' ? `${inr(success.total)} paid. Your GST invoice is ready to print.` : `${inr(success.total)} payable by cash/UPI/card when you receive the parts.`],
    ] as const;
    return (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#001233]/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Order placed">
            <div className="w-full max-w-md overflow-hidden rounded-[24px] bg-white shadow-[0_40px_90px_-24px_rgba(0,18,51,.8)]">
                <div className="rf-han-gradient relative px-6 pb-6 pt-7 text-center text-white">
                    <button onClick={() => setOpen(false)} aria-label="Close"
                        className="absolute right-4 top-4 rounded-lg p-1.5 text-blue-200 transition hover:bg-white/15 hover:text-white">
                        <XCircle className="h-5 w-5" />
                    </button>
                    <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-400/20 ring-2 ring-emerald-300/60">
                        <CheckCircle2 className="h-9 w-9 text-emerald-300" />
                    </span>
                    <h2 className="mt-3 text-2xl font-black tracking-tight">Order placed!</h2>
                    <p className="mt-1 text-sm font-bold text-blue-200">The store will confirm it shortly</p>
                    <p className="mx-auto mt-4 inline-block rounded-xl bg-white/10 px-4 py-2 font-mono text-lg font-black tracking-widest ring-1 ring-white/25">
                        {success.order_code}
                    </p>
                </div>
                <div className="px-6 py-5">
                    <ol className="space-y-3.5">
                        {steps.map(([Icon, title, text], i) => (
                            <li key={title} className="flex gap-3">
                                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0047ab] ring-1 ring-blue-100">
                                    <Icon className="h-5 w-5" />
                                    <span className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[#0047ab] text-[10px] font-black text-white">{i + 1}</span>
                                </span>
                                <span>
                                    <b className="block text-sm text-slate-900">{title}</b>
                                    <span className="text-[13px] leading-relaxed text-slate-500">{text}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                    <div className="mt-6 flex gap-2.5">
                        <button onClick={() => setOpen(false)} className="rfx-btn rfx-btn-primary flex-1 !py-3">Track my order</button>
                        <Link href="/parts" className="rfx-btn rfx-btn-outline flex-1 !py-3">Shop more parts</Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
