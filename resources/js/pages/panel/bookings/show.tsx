import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarCheck, CalendarClock, CheckCircle2, Flag, PlayCircle, Plus, Printer, Search, Trash2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Badge, CarSpecs, ComplianceIcons, Empty, Field, PageHead, Pagination, Stat, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Bike, Booking, OverduePreview, Paginator, Settlement, Store, User } from '@/types';
import { ConditionCompare, OverdueBanner, SettlementBreakup, TripTimeline } from '@/components/trip-ui';
import { fmtDT } from '../../customer/shared';


export default function BookingShow({ booking: b, isAdmin, settlement, overduePreview, documentsVerified, canVerifyConfirm }: { booking: Booking; isAdmin: boolean; settlement: Settlement; overduePreview?: OverduePreview | null; documentsVerified: boolean; canVerifyConfirm: boolean }) {
    const base = isAdmin ? '/admin' : '/panel';
    const isCar = b.vehicle_type === 'car';
    const act = (action: string, msg: string) => { if (confirm(msg)) router.post(`${base}/bookings/${b.id}/${action}`); };
    const damageForm = useForm({ description: '', amount: '', angle: '', is_accident: false });
    const settleForm = useForm({ method: 'manual' });
    const extForm = useForm({ new_ends_at: '', reason: '', payment_method: 'cash' });
    const [extPay, setExtPay] = useState<Record<number, string>>({});
    const [rejectReason, setRejectReason] = useState<Record<number, string>>({});
    const minExt = new Date(new Date(b.ends_at).getTime() + 3600_000).toISOString().slice(0, 16);
    return (
        <PanelLayout>
            <Head title={`Booking ${b.booking_code}`} />
            <PageHead title={b.booking_code} subtitle={`${b.bike?.name} · ${b.store?.name}, ${b.store?.city}`}
                action={<span className="flex flex-wrap gap-2"><VehicleBadge type={b.vehicle_type} />{isCar && <Badge value={b.driver_option} />}<Badge value={b.status} /><Badge value={b.payment_status} /></span>} />
            <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
                <div className="space-y-5">
                    <section className="rf-card overflow-hidden">
                        <img src={b.bike?.image_url} alt={b.bike?.name} className="aspect-[16/7] w-full object-cover" />
                        <div className="p-6">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-black">{b.bike?.name} <span className="font-semibold text-slate-400">· {b.bike?.registration_number}</span></p>
                                <ComplianceIcons compliance={b.bike?.compliance} />
                            </div>
                            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                                <div><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Customer</dt>
                                    <dd className="mt-0.5 font-bold">{b.customer?.name}<span className="block text-xs font-semibold text-slate-400">{b.customer?.phone} · {b.customer?.email}</span></dd></div>
                                <div><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Source</dt><dd className="mt-0.5"><Badge value={b.source} /></dd></div>
                                <div><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Pickup</dt><dd className="mt-0.5 font-bold">{fmtDT(b.starts_at)}</dd></div>
                                <div><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Return</dt><dd className="mt-0.5 font-bold">{fmtDT(b.ends_at)} ({b.price_breakdown})</dd></div>
                                <div className="sm:col-span-2"><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Handover</dt>
                                    <dd className="mt-0.5 font-bold">{b.delivery_type === 'delivery' ? `Delivery to ${b.delivery_address} ${b.delivery_pincode ?? ''}` : `Self pickup · ${b.store?.address ?? b.store?.city}`}</dd></div>
                                {isCar && <div className="sm:col-span-2"><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Driver & included km</dt>
                                    <dd className="mt-0.5 font-bold">{b.driver_option === 'with_driver' ? `With driver · ${inr(b.driver_charge)}` : 'Self-drive'}{b.included_km ? ` · ${b.included_km} km included (${b.km_per_day} km/day, extra ${inr(b.extra_km_charge)}/km)` : ' · unlimited km'}</dd>
                                    {b.bike && <CarSpecs bike={b.bike} className="mt-1.5" />}</div>}
                                {b.notes && <div className="sm:col-span-2"><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Notes</dt><dd className="mt-0.5 font-semibold">{b.notes}</dd></div>}
                            </dl>
                        </div>
                    </section>

                    <section className="rf-card p-6">
                        <h2 className="text-lg font-black">Trip & condition check</h2>
                        <div className="mt-3"><TripTimeline b={b} /></div>
                        <div className="mt-4 space-y-4">
                            <OverdueBanner b={b} preview={overduePreview} />
                            {(b.start_odometer != null || b.end_odometer != null) && (
                                <p className="text-sm font-semibold text-slate-600">Odometer: {b.start_odometer?.toLocaleString('en-IN') ?? '—'} km → {b.end_odometer?.toLocaleString('en-IN') ?? '—'} km
                                    {b.start_odometer != null && b.end_odometer != null ? ` · ${(b.end_odometer - b.start_odometer).toLocaleString('en-IN')} km ${isCar ? 'driven' : 'ridden'}` : ''}
                                    {b.start_fuel ? ` · Fuel ${b.start_fuel}` : ''}{b.end_fuel ? ` → ${b.end_fuel}` : ''}
                                    {Number(b.extra_hours) > 0 ? ` · Extra ${b.extra_hours}h = ${inr(b.extra_hours_amount)}` : ''}
                                    {Number(b.extra_km) > 0 ? ` · Extra ${b.extra_km} km = ${inr(b.extra_km_amount)}` : ''}</p>
                            )}
                            <ConditionCompare photos={b.trip_photos} />
                            {b.status === 'returned' && (
                                <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
                                    <p className="font-black text-[#00285e]">Record damage</p>
                                    <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_120px_130px_auto]" onSubmit={(e) => { e.preventDefault(); damageForm.post(`${base}/bookings/${b.id}/damage`, { preserveScroll: true, onSuccess: () => damageForm.reset() }); }}>
                                        <Field label="Description" error={damageForm.errors.description}>
                                            <input required value={damageForm.data.description} onChange={(e) => damageForm.setData('description', e.target.value)} placeholder={isCar ? 'e.g. Dent on right door' : 'e.g. Scratch on right fairing'} className="rf-input" />
                                        </Field>
                                        <Field label="Deduction ₹" error={damageForm.errors.amount}>
                                            <input required type="number" min={0} value={damageForm.data.amount} onChange={(e) => damageForm.setData('amount', e.target.value)} className="rf-input" />
                                        </Field>
                                        <Field label="Side">
                                            <select value={damageForm.data.angle} onChange={(e) => damageForm.setData('angle', e.target.value)} className="rf-input">
                                                <option value="">Any</option>{['front','back','left','right'].map((a) => <option key={a} value={a}>{titleCase(a)}</option>)}
                                            </select>
                                        </Field>
                                        <button disabled={damageForm.processing} className="rf-btn rf-btn-dark self-end"><Plus className="h-4 w-4" /> Add</button>
                                    </form>
                                    <label className="mt-3 flex items-center gap-2 text-sm font-bold text-slate-700">
                                        <input type="checkbox" checked={damageForm.data.is_accident} onChange={(e) => damageForm.setData('is_accident', e.target.checked)} className="h-4 w-4 accent-[#0047ab]" />
                                        This damage is from an accident
                                    </label>
                                </div>
                            )}
                            {(b.damage_items ?? []).length > 0 && (
                                <ul className="space-y-1.5 text-sm font-semibold text-slate-600">
                                    {(b.damage_items ?? []).map((d) => (
                                        <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-2">
                                            <span>{d.description}{d.angle ? ` (${d.angle})` : ''}{d.is_accident ? ' · accident' : ''}</span>
                                            <span className="flex items-center gap-2"><span className="font-black text-red-700">{inr(d.amount)}</span>
                                            {b.status === 'returned' && <button onClick={() => { if (confirm('Remove this damage item?')) router.delete(`${base}/bookings/${b.id}/damage/${d.id}`, { preserveScroll: true }); }} className="text-red-500 hover:text-red-700" aria-label="Remove damage"><Trash2 className="h-4 w-4" /></button>}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </section>
                    {['confirmed', 'on_trip'].includes(b.status) && (
                        <section className="rf-card p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><CalendarClock className="h-5 w-5 text-[#0047ab]" /> Extension</h2>
                            <div className="mt-3 space-y-2">
                                {(b.extensions ?? []).map((e) => (
                                    <div key={e.id} className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
                                        <p className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="font-bold">Till {fmtDT(e.new_ends_at)} · {inr(e.amount)} ({e.price_breakdown})</span>
                                            <span className="flex gap-1.5"><Badge value={e.status} /><Badge value={e.payment_status} /></span>
                                        </p>
                                        {e.reason && <p className="mt-1 font-semibold text-slate-500">“{e.reason}”{e.requester ? ` — ${e.requester.name}` : ''}</p>}
                                        {e.status === 'pending' && (
                                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                                <select value={extPay[e.id] ?? 'cash'} onChange={(ev) => setExtPay({ ...extPay, [e.id]: ev.target.value })} className="rf-input !w-auto" aria-label="Extension payment">
                                                    <option value="cash">Cash paid</option><option value="card">Card paid</option><option value="upi">UPI paid</option>
                                                    <option value="test">Test payment</option><option value="pay_at_store">Collect at store (due)</option>
                                                </select>
                                                <button onClick={() => router.post(`${base}/bookings/${b.id}/extensions/${e.id}/approve`, { payment_method: extPay[e.id] ?? 'cash' }, { preserveScroll: true })} className="rf-btn rf-btn-han !py-2"><CheckCircle2 className="h-4 w-4" /> Approve</button>
                                                <button onClick={() => { if (confirm('Reject this extension request?')) router.post(`${base}/bookings/${b.id}/extensions/${e.id}/reject`, {}, { preserveScroll: true }); }} className="rf-btn rf-btn-danger !py-2">Reject</button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_150px_auto]" onSubmit={(e) => { e.preventDefault(); extForm.post(`${base}/bookings/${b.id}/extend`, { preserveScroll: true, onSuccess: () => extForm.reset() }); }}>
                                <Field label="Extend directly till" error={extForm.errors.new_ends_at}>
                                    <input type="datetime-local" min={minExt} required value={extForm.data.new_ends_at} onChange={(e) => extForm.setData('new_ends_at', e.target.value)} className="rf-input" />
                                </Field>
                                <Field label="Reason" error={extForm.errors.reason}>
                                    <input value={extForm.data.reason} onChange={(e) => extForm.setData('reason', e.target.value)} placeholder="Customer request" className="rf-input" />
                                </Field>
                                <Field label="Payment">
                                    <select value={extForm.data.payment_method} onChange={(e) => extForm.setData('payment_method', e.target.value)} className="rf-input">
                                        <option value="cash">Cash paid</option><option value="card">Card paid</option><option value="upi">UPI paid</option>
                                        <option value="test">Test payment</option><option value="pay_at_store">Due at store</option>
                                    </select>
                                </Field>
                                <button disabled={extForm.processing} className="rf-btn rf-btn-dark self-end">Extend</button>
                            </form>
                            <p className="mt-2 text-xs font-semibold text-slate-400">Extension rent is priced at the best hourly/daily/weekly mix (plus driver days on with-driver car bookings; included km grows too) and blocked if the next customer has booked the vehicle.</p>
                        </section>
                    )}
                    <section className="rf-card p-6">
                        <h2 className="text-lg font-black">Customer documents</h2>
                        <p className={`mt-2 rounded-xl px-4 py-3 text-sm font-bold ${documentsVerified ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                            {documentsVerified ? 'Aadhaar + driving licence verified — this booking can be confirmed.' : 'Documents not verified yet — the booking cannot be confirmed until both are verified.'}
                        </p>
                        <div className="mt-3 space-y-2 text-sm font-semibold">
                            {(b.customer?.documents ?? []).length === 0 && <p className="text-slate-500">No documents uploaded yet.</p>}
                            {(b.customer?.documents ?? []).map((d) => (
                                <div key={d.id} className="rounded-xl bg-slate-50 px-4 py-3">
                                    <p className="flex flex-wrap items-center justify-between gap-2">
                                        <span>{d.type === 'aadhaar' ? 'Aadhaar card' : 'Driving licence'} {d.masked_number ? `· ${d.masked_number}` : ''}</span>
                                        <span className="flex items-center gap-2"><Badge value={d.status} />
                                        {d.has_file && <a href={`/documents/${d.id}/download`} className="font-black text-blue-700 underline">View file</a>}</span>
                                    </p>
                                    {d.status === 'rejected' && d.rejection_reason && <p className="mt-1 text-xs font-bold text-red-600">Rejected: {d.rejection_reason} — customer asked to re-upload.</p>}
                                    {canVerifyConfirm && d.status !== 'verified' && (
                                        <div className="mt-3 flex flex-wrap items-center gap-2">
                                            <button onClick={() => router.post(`${base}/bookings/${b.id}/documents/${d.id}/verify`, {}, { preserveScroll: true })} className="rf-btn rf-btn-han !px-3.5 !py-2"><CheckCircle2 className="h-4 w-4" /> Verify</button>
                                            <input value={rejectReason[d.id] ?? ''} onChange={(e) => setRejectReason({ ...rejectReason, [d.id]: e.target.value })}
                                                placeholder="Rejection reason (e.g. photo blurry)" className="rf-input !w-auto flex-1" />
                                            <button disabled={!(rejectReason[d.id] ?? '').trim()}
                                                onClick={() => router.post(`${base}/bookings/${b.id}/documents/${d.id}/reject`, { reason: rejectReason[d.id] }, { preserveScroll: true })}
                                                className="rf-btn rf-btn-danger !px-3.5 !py-2">Reject</button>
                                        </div>
                                    )}
                                    {!canVerifyConfirm && d.status !== 'verified' && <p className="mt-2 text-xs font-bold text-slate-400">Verification is done by the vendor or superadmin.</p>}
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
                <aside className="rf-card h-fit p-6">
                    <h2 className="text-lg font-black">Payment</h2>
                    <dl className="mt-4 space-y-2.5 text-sm">
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Rent</dt><dd className="font-black">{inr(b.rent_amount)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Delivery</dt><dd className="font-bold">{Number(b.delivery_charge) ? inr(b.delivery_charge) : 'Free'}</dd></div>
                        {Number(b.driver_charge) > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver</dt><dd className="font-bold">{inr(b.driver_charge)}</dd></div>}
                        {b.included_km ? <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Included km</dt><dd className="font-extrabold text-[#0047ab]">{b.included_km} km · extra {inr(b.extra_km_charge)}/km</dd></div> : null}
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-bold">{inr(b.deposit_amount)}</dd></div>
                        <div className="flex justify-between border-t border-slate-100 pt-3 text-base"><dt className="font-black">Total</dt><dd className="font-black text-[#0047ab]">{inr(b.total_amount)}</dd></div>
                        <div className="flex justify-between"><dt className="font-semibold text-slate-500">Paid ({titleCase(b.payment_method ?? '—')})</dt><dd className="font-bold text-emerald-600">{inr(b.amount_paid)}</dd></div>
                        {b.status === 'cancelled' && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refund</dt><dd className="font-bold">{inr(b.refund_amount)}</dd></div>}
                    </dl>
                    <div className="mt-5 space-y-2.5">
                        {b.status === 'pending' && <>
                            <button disabled={!documentsVerified || !canVerifyConfirm} onClick={() => act('confirm', 'Confirm this booking? The customer will then see Start Trip.')} className="rf-btn rf-btn-han w-full"><CheckCircle2 className="h-4 w-4" /> Confirm booking</button>
                            {!documentsVerified && <p className="text-center text-xs font-bold text-amber-600">Verify Aadhaar + licence in Customer documents to enable confirmation.</p>}
                            {!canVerifyConfirm && <p className="text-center text-xs font-bold text-slate-400">Only the vendor or superadmin can confirm.</p>}
                            <button onClick={() => act('reject', 'Reject this booking?')} className="rf-btn rf-btn-danger w-full"><XCircle className="h-4 w-4" /> Reject</button>
                        </>}
                        {['pending','confirmed'].includes(b.status) && (
                            <button onClick={() => act('cancel', 'Cancel this booking with the cancellation policy applied?')} className="rf-btn rf-btn-ghost w-full">Cancel booking</button>
                        )}
                        {b.status === 'confirmed' && <Link href={`${base}/bookings/${b.id}/trip/start`} className="rf-btn rf-btn-han w-full"><PlayCircle className="h-4 w-4" /> Start trip (4 photos)</Link>}
                        {b.status === 'on_trip' && <Link href={`${base}/bookings/${b.id}/trip/end`} className="rf-btn rf-btn-han w-full"><Flag className="h-4 w-4" /> End trip & return</Link>}
                        {b.status === 'settled' && <button onClick={() => act('complete', 'Mark this booking completed?')} className="rf-btn rf-btn-han w-full"><CheckCircle2 className="h-4 w-4" /> Complete booking</button>}
                        {['returned','settled','completed'].includes(b.status) && (
                            <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
                                <h3 className="font-black text-[#00285e]">Deposit settlement</h3>
                                <div className="mt-3"><SettlementBreakup b={b} settlement={settlement} /></div>
                                {b.status === 'returned' && (
                                    <form className="mt-4 space-y-2.5" onSubmit={(e) => { e.preventDefault(); if (confirm('Approve this settlement? Refund / extra payable will be recorded.')) settleForm.post(`${base}/bookings/${b.id}/settlement/approve`, { preserveScroll: true }); }}>
                                        <Field label="Refund / collection method">
                                            <select value={settleForm.data.method} onChange={(e) => settleForm.setData('method', e.target.value)} className="rf-input">
                                                <option value="manual">Manual (bank / cash)</option><option value="cash">Cash</option>
                                                <option value="card">Card</option><option value="upi">UPI</option>
                                                <option value="test">Test</option><option value="razorpay_refund">Razorpay refund</option>
                                            </select>
                                        </Field>
                                        <button disabled={settleForm.processing} className="rf-btn rf-btn-han w-full"><CheckCircle2 className="h-4 w-4" /> Approve settlement</button>
                                    </form>
                                )}
                                <Link href={`/bookings/${b.id}/settlement`} className="rf-btn rf-btn-ghost mt-2.5 w-full"><Printer className="h-4 w-4" /> Settlement receipt</Link>
                            </div>
                        )}
                        <Link href={`/bookings/${b.id}/receipt`} className="rf-btn rf-btn-ghost w-full"><Printer className="h-4 w-4" /> Receipt</Link>
                        <Link href={`${base}/bookings`} className="block text-center text-sm font-bold text-blue-700">← All bookings</Link>
                    </div>
                </aside>
            </div>
        </PanelLayout>
    );
}
