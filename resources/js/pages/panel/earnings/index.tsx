import { Head, Link, router, useForm } from '@inertiajs/react';
import { Download, IndianRupee } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination, Stat } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { EarningsSummary, Paginator, PayoutInfo, VendorPayout } from '@/types';

interface VendorRow { id: number; name: string; status: string; commission_percent: number | null; effective_commission_percent: number; summary: EarningsSummary; payout: PayoutInfo }
interface BreakRow { label: string; bookings: number; gross: number }

function SummaryCards({ s, isAdmin }: { s: EarningsSummary; isAdmin: boolean }) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat accent label={isAdmin ? 'Platform GMV (gross)' : 'Gross earnings'} value={inr(s.gross)} hint={`${s.bookings} bookings · ${s.parts_shop_orders ?? 0} parts-shop orders in period`} />
            <Stat label="Rental + delivery + driver" value={inr(s.rental_income + s.delivery_income + (s.driver_income ?? 0))} hint={`Rent ${inr(s.rental_income)} · Delivery ${inr(s.delivery_income)} · Driver ${inr(s.driver_income ?? 0)}`} />
            <Stat label="Extra hours/km/damage + parts shop" value={inr(s.extra_hours_income + (s.extra_km_income ?? 0) + s.damage_deductions + (s.parts_shop_income ?? 0))} hint={`Extra hrs ${inr(s.extra_hours_income)} · Extra km ${inr(s.extra_km_income ?? 0)} · Damage ${inr(s.damage_deductions)} · Parts shop ex-GST ${inr(s.parts_shop_income ?? 0)} (GST collected ${inr(s.parts_shop_gst ?? 0)})`} />
            <Stat label={isAdmin ? 'Platform commission' : `Commission (${s.commission_percent ?? 0}%)`} value={inr(s.commission ?? 0)} hint={`Vendor net ${inr(s.vendor_net ?? 0)} · Deposit refunds paid ${inr(s.refunds_paid)}`} />
        </div>
    );
}
function BreakTable({ title, rows }: { title: string; rows: BreakRow[] }) {
    return (
        <div className="rf-card overflow-hidden">
            <h2 className="px-5 pt-5 font-black">{title}</h2>
            <div className="rf-table-wrap mt-2"><table className="rf-table !min-w-0">
                <thead><tr><th className="rf-th">Name</th><th className="rf-th">Bookings</th><th className="rf-th text-right">Gross</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.label}><td className="rf-td font-bold text-slate-800">{r.label}</td><td className="rf-td">{r.bookings}</td><td className="rf-td text-right font-black">{inr(r.gross)}</td></tr>)}</tbody>
            </table>{rows.length === 0 && <Empty text="No earnings in this period yet." />}</div>
        </div>
    );
}

export default function Earnings(props: any) {
    const { isAdmin, period, summary, today, week, month, payouts } = props;
    const base = isAdmin ? '/admin' : '/panel';
    const payoutForm = useForm({ vendor_id: String(props.vendors?.[0]?.id ?? ''), amount: '', method: 'bank', reference: '', notes: '', paid_at: new Date().toISOString().slice(0, 10) });
    const periods = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All time']];
    return (
        <PanelLayout>
            <Head title="Earnings" />
            <PageHead title={isAdmin ? 'Platform earnings & payouts' : 'My earnings'}
                subtitle={isAdmin ? 'GMV, commission per vendor and payout ledger. Commission applies on gross (rent + delivery + driver + extra hours/km + damage + parts-shop income ex-GST).' : `Gross minus ${props.vendor?.commission_percent}% platform commission is your net. Deposit refunds are shown for records — they were never income.`}
                action={<a href={`${base}/earnings/export?period=${period}`} className="rf-btn rf-btn-ghost"><Download className="h-4 w-4" /> Export CSV</a>} />
            <div className="mb-5 flex flex-wrap gap-2">
                {periods.map(([v, label]) => (
                    <Link key={v} href={`${base}/earnings?period=${v}`} className={`rf-btn ${period === v ? 'rf-btn-han' : 'rf-btn-ghost'}`}>{label}</Link>
                ))}
                <span className="ml-auto flex flex-wrap gap-2 text-sm font-bold text-slate-500">
                    <span className="rounded-full bg-white px-3 py-2 ring-1 ring-slate-200">Today {inr(today.gross)}</span>
                    <span className="rounded-full bg-white px-3 py-2 ring-1 ring-slate-200">Week {inr(week.gross)}</span>
                    <span className="rounded-full bg-white px-3 py-2 ring-1 ring-slate-200">Month {inr(month.gross)}</span>
                </span>
            </div>
            <SummaryCards s={summary} isAdmin={isAdmin} />

            {!isAdmin && (
                <>
                    <div className="mt-6 grid gap-4 sm:grid-cols-3">
                        <Stat label="All-time net (after commission)" value={inr(props.payout.all_time_net)} />
                        <Stat label="Payouts received" value={inr(props.payout.payouts_paid)} />
                        <Stat accent label="Pending payout balance" value={inr(props.payout.pending_balance)} hint="Payable by RideFlow to you" />
                    </div>
                    <div className="mt-6 grid gap-5 xl:grid-cols-2 2xl:grid-cols-4">
                        <BreakTable title="Bikes vs cars" rows={props.byVehicleType ?? []} />
                        <BreakTable title="By store" rows={props.byStore} />
                        <BreakTable title="By vehicle" rows={props.byBike} />
                        <BreakTable title="By category" rows={props.byCategory} />
                    </div>
                </>
            )}

            {isAdmin && (
                <div className="mt-6"><BreakTable title="Bikes vs cars" rows={props.byVehicleType ?? []} /></div>
            )}
            {isAdmin && (
                <div className="mt-6 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
                    <div className="rf-card overflow-hidden">
                        <h2 className="px-5 pt-5 font-black">Vendors — period earnings, commission & pending payout</h2>
                        <p className="px-5 text-xs font-semibold text-slate-400">Global commission {props.globalCommission}% — set a per-vendor override below, blank = global.</p>
                        <div className="rf-table-wrap mt-2"><table className="rf-table min-w-[760px]">
                            <thead><tr><th className="rf-th">Vendor</th><th className="rf-th">Gross</th><th className="rf-th">Commission</th><th className="rf-th">Vendor net</th><th className="rf-th">Pending payout</th><th className="rf-th">Commission %</th></tr></thead>
                            <tbody>{(props.vendors as VendorRow[]).map((v) => (
                                <tr key={v.id}>
                                    <td className="rf-td"><b className="text-slate-900">{v.name}</b><span className="block"><Badge value={v.status} /></span></td>
                                    <td className="rf-td font-black">{inr(v.summary.gross)}<span className="block text-xs text-slate-400">{v.summary.bookings} bookings</span></td>
                                    <td className="rf-td">{inr(v.summary.commission ?? 0)}<span className="block text-xs text-slate-400">{v.effective_commission_percent}%</span></td>
                                    <td className="rf-td font-bold">{inr(v.summary.vendor_net ?? 0)}</td>
                                    <td className="rf-td font-black text-blue-700">{inr(v.payout.pending_balance)}<span className="block text-xs font-semibold text-slate-400">paid {inr(v.payout.payouts_paid)}</span></td>
                                    <td className="rf-td">
                                        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const val = (e.target as any).commission_percent.value; router.post(`/admin/vendors/${v.id}/commission`, { commission_percent: val === '' ? null : val }, { preserveScroll: true }); }}>
                                            <input name="commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={v.commission_percent ?? ''} placeholder={String(props.globalCommission)} className="rf-input !w-20 !py-1.5" />
                                            <button className="rf-btn rf-btn-ghost !px-3 !py-1.5 text-xs">Set</button>
                                        </form>
                                    </td>
                                </tr>))}</tbody>
                        </table></div>
                    </div>
                    <form onSubmit={(e) => { e.preventDefault(); payoutForm.post('/admin/earnings/payouts', { preserveScroll: true, onSuccess: () => payoutForm.setData('amount', '') }); }} className="rf-card h-fit p-6">
                        <h2 className="flex items-center gap-2 font-black"><IndianRupee className="h-5 w-5 text-blue-700" /> Record vendor payout</h2>
                        <div className="mt-4 grid gap-4">
                            <Field label="Vendor" error={payoutForm.errors.vendor_id}>
                                <select required value={payoutForm.data.vendor_id} onChange={(e) => payoutForm.setData('vendor_id', e.target.value)} className="rf-input">
                                    {(props.vendors as VendorRow[]).map((v) => <option key={v.id} value={v.id}>{v.name} — pending {inr(v.payout.pending_balance)}</option>)}
                                </select></Field>
                            <Field label="Amount (₹)" error={payoutForm.errors.amount}><input required type="number" min={0.01} step="0.01" value={payoutForm.data.amount} onChange={(e) => payoutForm.setData('amount', e.target.value)} className="rf-input" /></Field>
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Method" error={payoutForm.errors.method}>
                                    <select value={payoutForm.data.method} onChange={(e) => payoutForm.setData('method', e.target.value)} className="rf-input">
                                        {['bank', 'upi', 'cash', 'cheque'].map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                                    </select></Field>
                                <Field label="Paid on" error={payoutForm.errors.paid_at}><input required type="date" value={payoutForm.data.paid_at} onChange={(e) => payoutForm.setData('paid_at', e.target.value)} className="rf-input" /></Field>
                            </div>
                            <Field label="Reference (UTR / txn id)" error={payoutForm.errors.reference}><input value={payoutForm.data.reference} onChange={(e) => payoutForm.setData('reference', e.target.value)} className="rf-input" /></Field>
                            <Field label="Notes" error={payoutForm.errors.notes}><input value={payoutForm.data.notes} onChange={(e) => payoutForm.setData('notes', e.target.value)} className="rf-input" /></Field>
                        </div>
                        <button disabled={payoutForm.processing} className="rf-btn rf-btn-han mt-5 w-full">Record payout</button>
                    </form>
                </div>
            )}

            <div className="rf-card mt-6 overflow-hidden">
                <h2 className="px-5 pt-5 font-black">Payout ledger</h2>
                <div className="rf-table-wrap mt-2"><table className="rf-table">
                    <thead><tr><th className="rf-th">Date</th>{isAdmin && <th className="rf-th">Vendor</th>}<th className="rf-th">Method</th><th className="rf-th">Reference</th><th className="rf-th text-right">Amount</th></tr></thead>
                    <tbody>{(payouts as Paginator<VendorPayout>).data.map((p) => (
                        <tr key={p.id}><td className="rf-td">{p.paid_at}</td>{isAdmin && <td className="rf-td font-bold">{p.vendor?.name}</td>}
                            <td className="rf-td"><Badge value={p.method} /></td><td className="rf-td">{p.reference ?? '—'}{p.notes && <span className="block text-xs text-slate-400">{p.notes}</span>}</td>
                            <td className="rf-td text-right font-black text-emerald-600">{inr(p.amount)}</td></tr>))}</tbody>
                </table>{payouts.data.length === 0 && <Empty text="No payouts recorded yet." />}</div>
                <Pagination paginator={payouts} label="payouts" />
            </div>
        </PanelLayout>
    );
}
