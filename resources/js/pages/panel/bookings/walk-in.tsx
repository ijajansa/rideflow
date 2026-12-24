import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarCheck, CheckCircle2, Printer, Search } from 'lucide-react';
import { useState } from 'react';
import { Badge, CarSpecs, ComplianceIcons, Empty, Field, PageHead, RentalTermsLine, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Bike, Booking, User } from '@/types';
import { fmtDT } from '../../customer/shared';

interface Match { id: number; name: string; email: string; phone?: string | null; documents_verified: boolean; documents: { type: string; status: string }[] }

export default function WalkIn({ bikes, customers, matches, phoneQuery, queue, isAdmin }: {
    bikes: Bike[]; customers: User[]; matches: Match[]; phoneQuery: string; queue: Booking[]; isAdmin: boolean;
}) {
    const base = isAdmin ? '/admin' : '/panel';
    const [phone, setPhone] = useState(phoneQuery ?? '');
    const form = useForm({
        bike_id: String(bikes[0]?.id ?? ''), customer_id: '', customer_name: '', customer_phone: '', customer_email: '',
        aadhaar_number: '', licence_number: '', verify_documents: true,
        starts_at: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
        ends_at: new Date(Date.now() + 25 * 3600000).toISOString().slice(0, 16),
        delivery_type: 'pickup', driver_option: 'self_drive', delivery_address: '', delivery_pincode: '', payment_method: 'cash', notes: '',
    });
    const bike = bikes.find((b) => String(b.id) === String(form.data.bike_id));
    const selectedMatch = matches.find((m) => String(m.id) === String(form.data.customer_id));
    return (
        <PanelLayout>
            <Head title="Walk-in counter" />
            <PageHead title="Walk-in counter" subtitle="Fast counter booking — search by phone, verify documents at the counter, collect cash/UPI/card, confirm instantly when documents are verified." />
            <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
                <div className="space-y-5">
                    <section className="rf-card p-6">
                        <h2 className="font-black">1 · Find customer by phone</h2>
                        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); router.get(`${base}/bookings/create`, { phone: phone || undefined }, { preserveState: true }); }}>
                            <label className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200">
                                <Search className="h-4 w-4 text-slate-400" />
                                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number or name…" className="w-full bg-transparent py-2.5 text-sm font-semibold outline-none" />
                            </label>
                            <button className="rf-btn rf-btn-dark">Search</button>
                        </form>
                        {phoneQuery && (matches.length === 0
                            ? <p className="mt-3 text-sm font-semibold text-slate-500">No customer found — quick-register them in the form below.</p>
                            : <ul className="mt-3 space-y-2">{matches.map((m) => (
                                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
                                    <span><b className="text-slate-900">{m.name}</b><span className="block text-xs text-slate-400">{m.phone} · {m.email}</span></span>
                                    <span className="flex items-center gap-2">
                                        <Badge value={m.documents_verified ? 'verified' : 'pending'} />
                                        <button onClick={() => form.setData('customer_id', String(m.id))} className="rf-btn rf-btn-han !px-3 !py-1.5 text-xs">Use customer</button>
                                    </span>
                                </li>))}</ul>)}
                    </section>
                    <form onSubmit={(e) => { e.preventDefault(); form.post(`${base}/bookings`); }} className="rf-card w-full p-6">
                        <h2 className="mb-4 font-black">2 · Vehicle, documents & payment</h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Vehicle (bike or car)" error={form.errors.bike_id} className="sm:col-span-2">
                                <select required value={form.data.bike_id} onChange={(e) => { form.setData('bike_id', e.target.value); form.setData('driver_option', 'self_drive'); }} className="rf-input">
                                    <optgroup label="Bikes">{bikes.filter((b) => b.vehicle_type !== 'car').map((b) => <option key={b.id} value={b.id}>{b.name} · {b.registration_number} · {b.store?.name} ({b.category?.name} {inr(b.category?.daily_price)}/day)</option>)}</optgroup>
                                    <optgroup label="Cars">{bikes.filter((b) => b.vehicle_type === 'car').map((b) => <option key={b.id} value={b.id}>{b.name} · {b.registration_number} · {b.store?.name} ({b.category?.name} {inr(b.category?.daily_price)}/day)</option>)}</optgroup>
                                </select>
                            </Field>
                            {bike && <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><VehicleBadge type={bike.vehicle_type} /><ComplianceIcons compliance={bike.compliance} />{bike.vehicle_type === 'car' && <CarSpecs bike={bike} />}</div>}
                            {bike?.vehicle_type === 'car' && <div className="sm:col-span-2"><RentalTermsLine bike={bike} /></div>}
                            <Field label="Existing customer (optional)" error={form.errors.customer_id} className="sm:col-span-2">
                                <select value={form.data.customer_id} onChange={(e) => form.setData('customer_id', e.target.value)} className="rf-input">
                                    <option value="">— New walk-in customer (quick register) —</option>
                                    {customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone ?? c.email}</option>)}
                                </select>
                            </Field>
                            {selectedMatch && <p className="sm:col-span-2 flex items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-900">
                                <CheckCircle2 className="h-4 w-4" /> {selectedMatch.documents_verified ? 'Documents already verified — booking will confirm instantly.' : 'Documents not verified yet — tick counter verification below after checking originals.'}</p>}
                            {!form.data.customer_id && <>
                                <Field label="Customer name" error={form.errors.customer_name}><input required value={form.data.customer_name} onChange={(e) => form.setData('customer_name', e.target.value)} className="rf-input" /></Field>
                                <Field label="Customer phone" error={form.errors.customer_phone}><input required value={form.data.customer_phone} onChange={(e) => form.setData('customer_phone', e.target.value)} className="rf-input" /></Field>
                                <Field label="Customer email (optional)" error={form.errors.customer_email}><input type="email" value={form.data.customer_email} onChange={(e) => form.setData('customer_email', e.target.value)} className="rf-input" /></Field>
                                <span />
                            </>}
                            <Field label="Aadhaar number (seen at counter)" error={form.errors.aadhaar_number}><input value={form.data.aadhaar_number} onChange={(e) => form.setData('aadhaar_number', e.target.value)} className="rf-input" /></Field>
                            <Field label="Driving licence number (seen at counter)" error={form.errors.licence_number}><input value={form.data.licence_number} onChange={(e) => form.setData('licence_number', e.target.value)} className="rf-input" /></Field>
                            <label className="sm:col-span-2 flex items-start gap-2.5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200">
                                <input type="checkbox" checked={form.data.verify_documents} onChange={(e) => form.setData('verify_documents', e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                                I have physically checked the Aadhaar card + driving licence — mark documents verified (booking confirms instantly for vendor/superadmin).
                            </label>
                            <Field label="Pickup date & time" error={form.errors.starts_at}><input type="datetime-local" required value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} className="rf-input" /></Field>
                            <Field label="Return date & time (max 30 days)" error={form.errors.ends_at}><input type="datetime-local" required value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} className="rf-input" /></Field>
                            <Field label="Handover" error={form.errors.delivery_type}>
                                <select value={form.data.delivery_type} onChange={(e) => form.setData('delivery_type', e.target.value)} className="rf-input">
                                    <option value="pickup">Self pickup</option>
                                    <option value="delivery">Delivery to location (+{inr(bike?.store?.delivery_charge)})</option>
                                </select>
                            </Field>
                            {bike?.vehicle_type === 'car' && (
                            <Field label="Driver option" error={form.errors.driver_option}>
                                <select value={form.data.driver_option} onChange={(e) => form.setData('driver_option', e.target.value)} className="rf-input">
                                    <option value="self_drive">Self-drive</option>
                                    <option value="with_driver" disabled={!bike.rental_terms?.driver_available}>
                                        With driver{bike.rental_terms?.driver_available ? ` (+${inr(bike.rental_terms.driver_charge_per_day)}/day)` : ' — not available'}
                                    </option>
                                </select>
                            </Field>)}
                            <Field label="Payment collected" error={form.errors.payment_method}>
                                <select value={form.data.payment_method} onChange={(e) => form.setData('payment_method', e.target.value)} className="rf-input">
                                    <option value="cash">Cash — paid (rent + deposit)</option><option value="upi">UPI — paid</option>
                                    <option value="card">Card — paid</option><option value="pay_at_store">Pay later at store</option>
                                </select>
                            </Field>
                            {form.data.delivery_type === 'delivery' && <>
                                <Field label="Delivery address" error={form.errors.delivery_address}><input required value={form.data.delivery_address} onChange={(e) => form.setData('delivery_address', e.target.value)} className="rf-input" /></Field>
                                <Field label="PIN code" error={form.errors.delivery_pincode}><input value={form.data.delivery_pincode} onChange={(e) => form.setData('delivery_pincode', e.target.value)} className="rf-input" /></Field>
                            </>}
                            <Field label="Notes" error={form.errors.notes} className="sm:col-span-2"><input value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} className="rf-input" /></Field>
                        </div>
                        <button disabled={form.processing} className="rf-btn rf-btn-han mt-6 !px-6 !py-3"><CalendarCheck className="h-4 w-4" /> Create walk-in booking</button>
                        <p className="mt-2 text-xs font-semibold text-slate-400">After creation you land on the booking — print the receipt from there.</p>
                    </form>
                </div>
                <aside className="rf-card h-fit overflow-hidden">
                    <h2 className="px-5 pt-5 font-black">Today&apos;s counter queue</h2>
                    <p className="px-5 text-xs font-semibold text-slate-400">Walk-in pickups scheduled today.</p>
                    <ul className="mt-3 divide-y divide-slate-100">
                        {queue.map((b) => (
                            <li key={b.id} className="px-5 py-3.5">
                                <div className="flex items-center justify-between gap-2">
                                    <Link href={`${base}/bookings/${b.id}`} className="font-black text-blue-700 hover:underline">{b.booking_code}</Link>
                                    <Badge value={b.status} />
                                </div>
                                <p className="mt-0.5 flex items-center gap-2 text-sm font-bold text-slate-800"><VehicleBadge type={b.vehicle_type ?? b.bike?.vehicle_type} /> {b.customer?.name} · {b.bike?.name}</p>
                                <p className="text-xs font-semibold text-slate-400">{fmtDT(b.starts_at)} → {fmtDT(b.ends_at)} · {inr(b.total_amount)}</p>
                                <Link href={`/bookings/${b.id}/receipt`} className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-blue-700"><Printer className="h-3 w-3" /> Print receipt</Link>
                            </li>
                        ))}
                    </ul>
                    {queue.length === 0 && <Empty text="No walk-ins yet today." />}
                </aside>
            </div>
        </PanelLayout>
    );
}
