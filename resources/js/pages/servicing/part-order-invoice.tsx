import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import { Badge } from '@/components/rideflow-ui';
import { fmtDT, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { PartOrder, SharedProps } from '@/types';

export default function PartOrderInvoice({ order: o, layout }: { order: PartOrder; layout: 'panel' | 'public' }) {
    const { settings } = usePage<SharedProps>().props;
    const back = layout === 'public' ? `/my/part-orders/${o.id}` : `${panelBase()}/part-orders/${o.id}`;
    const body = (
        <div className={layout === 'public' ? 'mx-auto max-w-[780px] px-4 pb-10 pt-8 sm:px-6' : 'mx-auto max-w-[860px]'}>
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
                <Link href={back} className="rf-btn rf-btn-ghost"><ArrowLeft className="h-4 w-4" /> Back</Link>
                <button onClick={() => window.print()} className="rf-btn rf-btn-han"><Printer className="h-4 w-4" /> Print / save PDF</button>
            </div>
            <div className="rf-card overflow-hidden">
                <div className="rf-han-gradient p-6 text-white sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-200">{settings.site_name} · {o.store?.name}</p>
                            <h1 className="mt-1 text-2xl font-black sm:text-3xl">Spare parts tax invoice</h1>
                            <p className="mt-1 text-sm font-semibold text-blue-100">
                                {o.order_code} · {o.store?.city}{o.store?.address ? ` · ${o.store.address}` : ''}
                            </p>
                        </div>
                        <div className="text-right text-sm font-semibold text-blue-100">
                            <p>{fmtDT(o.created_at)}</p>
                            {o.store?.phone && <p>{o.store.phone}</p>}
                        </div>
                    </div>
                </div>
                <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="text-lg font-black text-slate-900">{o.customer_name}</p>
                            <p className="text-sm font-semibold text-slate-500">
                                {o.customer_phone ?? ''}{o.customer_email ? ` · ${o.customer_email}` : ''}
                            </p>
                            <p className="mt-1 text-sm font-semibold text-slate-500">
                                {o.fulfillment === 'delivery'
                                    ? `Delivery: ${o.delivery_address ?? ''}, ${o.delivery_city ?? ''} ${o.delivery_pincode ?? ''}`
                                    : `Store pickup: ${o.store?.name}, ${o.store?.city}`}
                            </p>
                        </div>
                        <span className="flex gap-1.5"><Badge value={o.status} /><Badge value={o.payment_status} /></span>
                    </div>
                    <div className="mt-5 overflow-hidden rounded-2xl border border-slate-100">
                        <div className="rf-table-wrap">
                            <table className="rf-table">
                                <thead><tr>
                                    <th className="rf-th">Part</th><th className="rf-th">Qty</th>
                                    <th className="rf-th">Rate (ex-GST)</th><th className="rf-th">GST</th>
                                    <th className="rf-th text-right">Amount</th>
                                </tr></thead>
                                <tbody>
                                    {(o.items ?? []).map((i) => (
                                        <tr key={i.id}>
                                            <td className="rf-td">
                                                <span className="font-bold text-slate-900">{i.name_snapshot}</span>
                                                <span className="block text-xs font-semibold text-slate-400">
                                                    {i.brand_snapshot ? `${i.brand_snapshot} · ` : ''}{i.sku_snapshot}
                                                </span>
                                            </td>
                                            <td className="rf-td">{i.qty}</td>
                                            <td className="rf-td">{inr(i.unit_price)}</td>
                                            <td className="rf-td">{Number(i.gst_percent)}% · {inr(i.line_gst)}</td>
                                            <td className="rf-td text-right font-black text-slate-900">{inr(i.line_total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="border-t-2 border-slate-100 text-sm">
                                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">Items (ex-GST)</td>
                                        <td className="rf-td text-right font-bold">{inr(o.subtotal)}</td></tr>
                                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">GST total</td>
                                        <td className="rf-td text-right font-bold">{inr(o.gst_total)}</td></tr>
                                    <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">
                                        {o.fulfillment === 'delivery' ? 'Delivery charge' : 'Store pickup'}</td>
                                        <td className="rf-td text-right font-bold">{Number(o.delivery_charge) > 0 ? inr(o.delivery_charge) : 'Free'}</td></tr>
                                    <tr><td colSpan={4} className="rf-td font-black text-slate-900">Grand total</td>
                                        <td className="rf-td text-right text-base font-black text-[#0047ab]">{inr(o.total)}</td></tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                    <dl className="mt-5 space-y-2 text-sm">
                        <div className="flex justify-between">
                            <dt className="font-semibold text-slate-500">Payment</dt>
                            <dd className="font-black text-slate-900">{titleCase(o.payment_method)} · {titleCase(o.payment_status)}
                                {o.payment_reference ? ` · ${o.payment_reference}` : ''}</dd>
                        </div>
                        {o.status === 'cancelled' && (
                            <div className="flex justify-between">
                                <dt className="font-semibold text-slate-500">Cancelled</dt>
                                <dd className="font-bold text-red-600">{o.cancel_reason ?? '—'}
                                    {o.payment_status === 'refunded' ? ' · refunded' : ''}</dd>
                            </div>
                        )}
                    </dl>
                    <p className="mt-6 border-t border-dashed border-slate-200 pt-4 text-xs font-semibold leading-relaxed text-slate-400">
                        Computer-generated GST invoice from {settings.site_name}. Prices are ex-GST per line with GST % shown;
                        delivery (if any) is added after tax. Please check parts at hand-over and keep this invoice for warranty claims.
                    </p>
                </div>
            </div>
        </div>
    );
    return layout === 'public'
        ? <PublicLayout><Head title={`Invoice ${o.order_code}`} />{body}</PublicLayout>
        : <PanelLayout><Head title={`Invoice ${o.order_code}`} />{body}</PanelLayout>;
}
