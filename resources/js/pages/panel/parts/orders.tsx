import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, IndianRupee, Package, PackageCheck, Search, ShoppingBag, Truck } from 'lucide-react';
import { useState } from 'react';
import { Badge, Empty, PageHead, Pagination, Stat } from '@/components/rideflow-ui';
import { fmtDT, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, PartOrder, Store, WorkshopStats } from '@/types';

interface Shop { placed: number; to_pack: number; in_transit: number; month_orders: number; month_income: number; month_gmv: number; low_stock: number }
interface Props {
    orders: Paginator<PartOrder>; filters: Record<string, string>; stores: Store[];
    stats: WorkshopStats; shop: Shop;
}
const STATUSES = ['placed', 'confirmed', 'packed', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'];
const NEXT_LABEL: Record<string, string> = {
    confirmed: 'Confirm', packed: 'Mark packed', ready_for_pickup: 'Ready for pickup',
    out_for_delivery: 'Out for delivery', delivered: 'Mark delivered', cancelled: 'Cancel',
};

export default function PartOrders({ orders, filters, stores, shop }: Props) {
    const base = panelBase();
    const [q, setQ] = useState(filters.q ?? '');
    const apply = (patch: Record<string, string>) =>
        router.get(`${base}/part-orders`, { ...filters, ...patch }, { preserveScroll: true });
    const act = (o: PartOrder, status: string) => {
        if (status === 'cancelled' && !confirm(`Cancel order ${o.order_code}? Stock goes back and paid orders are refunded.`)) return;
        router.post(`${base}/part-orders/${o.id}/transition`, { status }, { preserveScroll: true });
    };

    return (
        <PanelLayout>
            <Head title="Part Orders" />
            <PageHead title="Part Orders"
                subtitle="Online spare-parts shop orders, newest first · stock reserved at checkout · confirm → pack → pickup/delivery."
                action={<span className="flex gap-2">
                    <Link href={`${base}/spare-parts`} className="rf-btn rf-btn-ghost">Spare parts</Link>
                    <Link href={`${base}/part-sales`} className="rf-btn rf-btn-ghost">Counter sales</Link>
                </span>} />

            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat accent label="New orders to confirm" value={shop.placed} hint={`${shop.to_pack} confirmed, waiting to pack`} />
                <Stat label="Packed / in transit" value={shop.in_transit} hint="Ready for pickup or out for delivery" />
                <Stat label="Shop sales (month)" value={inr(shop.month_gmv)} hint={`${shop.month_orders} earning orders · income ex-GST ${inr(shop.month_income)}`} />
                <Stat label="Low-stock parts" value={shop.low_stock} hint="At or below threshold — reorder soon" />
            </div>
            {shop.placed > 0 && (
                <button onClick={() => apply({ status: 'placed' })}
                    className="mb-5 flex w-full items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm font-bold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {shop.placed} new parts order{shop.placed === 1 ? '' : 's'} waiting for store confirmation — view →
                </button>
            )}

            <div className="rf-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap">
                <form onSubmit={(e) => { e.preventDefault(); apply({ q }); }} className="relative min-w-52 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input className="rf-input !pl-9" placeholder="Order code, customer, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
                </form>
                <select className="rf-input sm:!w-48" value={filters.status ?? ''} onChange={(e) => apply({ status: e.target.value })} aria-label="Status">
                    <option value="">All statuses</option>
                    {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                </select>
                <select className="rf-input sm:!w-56" value={filters.store_id ?? ''} onChange={(e) => apply({ store_id: e.target.value })} aria-label="Store">
                    <option value="">All stores</option>
                    {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                </select>
                <select className="rf-input sm:!w-44" value={filters.fulfillment ?? ''} onChange={(e) => apply({ fulfillment: e.target.value })} aria-label="Fulfillment">
                    <option value="">Pickup + delivery</option>
                    <option value="pickup">Store pickup</option>
                    <option value="delivery">Home delivery</option>
                </select>
            </div>

            <div className="rf-card overflow-hidden">
                {orders.data.length === 0 ? <Empty text="No parts orders match. New online orders appear here instantly with a dashboard popup + sound." /> : (
                    <div className="rf-table-wrap">
                        <table className="rf-table">
                            <thead><tr>
                                <th className="rf-th">Order</th><th className="rf-th">Customer</th>
                                <th className="rf-th">Parts</th><th className="rf-th">Store</th>
                                <th className="rf-th">Total</th><th className="rf-th">Status</th><th className="rf-th text-right">Actions</th>
                            </tr></thead>
                            <tbody>
                                {orders.data.map((o) => (
                                    <tr key={o.id}>
                                        <td className="rf-td">
                                            <Link href={`${base}/part-orders/${o.id}`} className="font-mono font-black text-[#0047ab] hover:underline">{o.order_code}</Link>
                                            <span className="block text-xs font-semibold text-slate-400">{fmtDT(o.created_at)}</span>
                                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-slate-500">
                                                {o.fulfillment === 'delivery' ? <Truck className="h-3.5 w-3.5 text-[#0047ab]" /> : <PackageCheck className="h-3.5 w-3.5 text-[#0047ab]" />}
                                                {o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
                                            </span>
                                        </td>
                                        <td className="rf-td">
                                            <span className="font-bold text-slate-900">{o.customer_name}</span>
                                            <span className="block text-xs font-semibold text-slate-400">{o.customer_phone ?? o.customer?.phone ?? ''}</span>
                                        </td>
                                        <td className="rf-td max-w-56">
                                            <span className="line-clamp-2 font-semibold text-slate-600">
                                                {(o.items ?? []).map((i) => `${i.name_snapshot} × ${i.qty}`).join(', ')}
                                            </span>
                                        </td>
                                        <td className="rf-td">{o.store?.name}<span className="block text-xs font-semibold text-slate-400">{o.store?.city}</span></td>
                                        <td className="rf-td">
                                            <span className="font-black text-slate-900">{inr(o.total)}</span>
                                            <span className="block text-xs font-semibold text-slate-400">{titleCase(o.payment_method)} · {titleCase(o.payment_status)}</span>
                                        </td>
                                        <td className="rf-td"><Badge value={o.status} /></td>
                                        <td className="rf-td">
                                            <span className="flex flex-wrap justify-end gap-1.5">
                                                {o.next_statuses.filter((s) => s !== 'cancelled').map((s) => (
                                                    <button key={s} onClick={() => act(o, s)} className="rf-btn rf-btn-han !px-3 !py-1.5 text-xs">{NEXT_LABEL[s] ?? titleCase(s)}</button>
                                                ))}
                                                {o.can_cancel && (
                                                    <button onClick={() => act(o, 'cancelled')} className="rf-btn rf-btn-danger !px-3 !py-1.5 text-xs">Cancel</button>
                                                )}
                                                <Link href={`${base}/part-orders/${o.id}`} className="rf-btn rf-btn-ghost !px-3 !py-1.5 text-xs">View</Link>
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination paginator={orders} label="part orders" />
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
                <ShoppingBag className="h-4 w-4 text-[#0047ab]" />
                Shop income (ex-GST + delivery) flows into Earnings &amp; Reports. <IndianRupee className="h-3.5 w-3.5" /> GST collected is shown separately there.
                <Package className="ml-1 h-4 w-4 text-[#0047ab]" /> Cancel is allowed until packed and restocks automatically.
            </p>
        </PanelLayout>
    );
}
