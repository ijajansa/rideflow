import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, CalendarClock, Check, CreditCard, FileCheck2, Home, MapPin, ShieldCheck, Store as StoreIcon, Truck, UserRound, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, CarSpecs, ComplianceIcons, Field, VehicleBadge, vehiclePath } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import type { Bike, CustomerDocument, Quote, SharedProps } from '@/types';

function bestQuote(bike: Bike, hours: number, delivery: string, driverOption = 'self_drive'): Quote | null {
    if (hours < 1) return null;
    const c = bike.category!;
    const hp = Number(c.hourly_price), dp = Number(c.daily_price), wp = Number(c.weekly_price);
    let best: any = null;
    for (let w = 0; w <= Math.ceil(hours / 168); w++)
        for (let d = 0; d <= Math.ceil(Math.max(0, hours - w * 168) / 24); d++) {
            const h = Math.max(0, hours - w * 168 - d * 24);
            const rent = w * wp + d * dp + h * hp;
            if (!best || rent < best.rent - 0.001) best = { weeks: w, days: d, hours: h, rent };
        }
    const deliveryCharge = delivery === 'delivery' ? Number(bike.store?.delivery_charge ?? 0) : 0;
    const parts = [[best.weeks, 'week'], [best.days, 'day'], [best.hours, 'hour']].filter(([n]) => Number(n) > 0)
        .map(([n, u]) => `${n} ${u}${Number(n) > 1 ? 's' : ''}`).join(' + ');
    const terms = bike.rental_terms;
    const billedDays = Math.max(1, Math.ceil(hours / 24));
    const driverCharge = driverOption === 'with_driver' && terms?.driver_available ? billedDays * terms.driver_charge_per_day : 0;
    return { ...best, deposit: Number(c.deposit_amount), delivery_charge: deliveryCharge,
        driver_option: driverOption, driver_charge: driverCharge, billed_days: billedDays,
        km_per_day: terms?.km_per_day ?? null, extra_km_charge: terms?.extra_km_charge ?? 0,
        included_km: terms?.km_per_day ? billedDays * terms.km_per_day : null,
        total: best.rent + Number(c.deposit_amount) + deliveryCharge + driverCharge, breakdown: parts, duration_hours: hours };
}

export default function Checkout({ bike, quote: serverQuote, quoteError, available, blocked, initial, documents, hasDocuments, razorpay }: {
    bike: Bike; quote: Quote | null; quoteError: string | null; available: boolean | null;
    blocked: { starts_at: string; ends_at: string }[];
    initial: { starts_at: string; ends_at: string; delivery_type: string; driver_option?: string };
    documents: CustomerDocument[]; hasDocuments: boolean;
    razorpay: { configured: boolean; key: string | null };
}) {
    const { auth, settings } = usePage<SharedProps>().props;
    const user = auth.user;
    const [startsAt, setStartsAt] = useState(initial.starts_at);
    const [endsAt, setEndsAt] = useState(initial.ends_at);
    const [deliveryType, setDeliveryType] = useState(initial.delivery_type);
    const [driverOption, setDriverOption] = useState(initial.driver_option ?? 'self_drive');
    const isCar = bike.vehicle_type === 'car';
    const terms = bike.rental_terms;
    const form = useForm({ starts_at: initial.starts_at, ends_at: initial.ends_at, delivery_type: initial.delivery_type,
        driver_option: initial.driver_option ?? 'self_drive',
        delivery_address: '', delivery_pincode: '', payment_method: 'test', notes: '' });

    const hours = useMemo(() => Math.ceil((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 3600000), [startsAt, endsAt]);
    const quote = useMemo(() => bestQuote(bike, hours, deliveryType, driverOption), [bike, hours, deliveryType, driverOption]);
    const maxDays = Number(settings.max_booking_days ?? 30);
    const tooLong = hours > maxDays * 24;
    const checkoutUrl = `${vehiclePath(bike)}/book?starts_at=${encodeURIComponent(startsAt)}&ends_at=${encodeURIComponent(endsAt)}&delivery_type=${deliveryType}&driver_option=${driverOption}`;
    const docFor = (t: string) => documents.find((d) => d.type === t);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, starts_at: startsAt, ends_at: endsAt, delivery_type: deliveryType, driver_option: driverOption }));
        form.post(`${vehiclePath(bike)}/book`);
    };

    return (
        <PublicLayout>
            <Head title={`Book ${bike.name}`} />
            <div className="rfx-wrap pb-6 pt-6">
                <Link href={vehiclePath(bike)} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline"><ArrowLeft className="h-4 w-4" /> Back to {isCar ? 'car' : 'bike'}</Link>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-[#001233] sm:text-4xl">Book your ride</h1>
                        <p className="rfx-sub mt-1.5">Choose your window, pickup or delivery, and pay — deposit is fully refundable after the trip.</p>
                    </div>
                    <ol className="flex items-center gap-2 text-xs font-extrabold sm:text-[13px]" aria-label="Checkout steps">
                        {[['1', `${isCar ? 'Car' : 'Bike'} & dates`, true], ['2', 'Documents', hasDocuments], ['3', 'Payment', false]].map(([n, label, done]: any, i: number) => (
                            <li key={label} className="flex items-center gap-2">
                                <span className={`grid h-7 w-7 place-items-center rounded-full ${done ? 'bg-[#0047ab] text-white' : 'bg-slate-200 text-slate-500'}`}>{done && i > 0 ? <Check className="h-4 w-4" /> : n}</span>
                                <span className={done ? 'text-[#001233]' : 'text-slate-400'}>{label}</span>
                                {i < 2 && <span className="mx-1 h-0.5 w-6 rounded bg-slate-200 sm:w-10" />}
                            </li>
                        ))}
                    </ol>
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
                    <form onSubmit={submit} className="space-y-5">
                        <section className="rfx-card overflow-hidden">
                            <div className="relative">
                                <img src={bike.image_url} alt={bike.name} className="aspect-[16/7] w-full object-cover" />
                                <span className="absolute left-4 top-4 flex gap-1.5"><Badge value={bike.status} /><VehicleBadge type={bike.vehicle_type} /></span>
                            </div>
                            <div className="p-5 sm:p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-black">{bike.name}</h2>
                                        <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-500">
                                            <MapPin className="h-4 w-4 text-blue-600" /> {bike.store?.name} · {bike.store?.city} · {bike.registration_number}
                                        </p>
                                    </div>
                                    <ComplianceIcons compliance={bike.compliance} />
                                </div>
                                {isCar && <CarSpecs bike={bike} className="mt-2.5" />}
                                <p className="mt-2 text-xs font-semibold text-slate-400">PUC · Insurance · {isCar ? 'Car' : 'Bike'} RC — green valid, amber expiring soon, red expired.</p>
                            </div>
                        </section>

                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><CalendarClock className="h-5 w-5 text-blue-600" /> Trip window</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <Field label="Pickup date & time" error={form.errors.starts_at}>
                                    <input type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="rfx-input" />
                                </Field>
                                <Field label={`Return date & time (max ${maxDays} days)`} error={form.errors.ends_at}>
                                    <input type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="rfx-input" />
                                </Field>
                            </div>
                            {tooLong && <p className="rf-error">Maximum booking is {maxDays} days (1 month).</p>}
                            {quoteError && <p className="rf-error">{quoteError}</p>}
                            {available === false && <p className="mt-2 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">This {isCar ? 'car' : 'bike'} is already booked for part of the selected window — try different dates.</p>}
                            {blocked.length > 0 && (
                                <div className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-[13px] font-semibold text-blue-900">
                                    <span className="font-extrabold">Already booked:</span>{' '}
                                    {blocked.slice(0, 4).map((b) => `${new Date(b.starts_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} → ${new Date(b.ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`).join(' · ')}
                                </div>
                            )}
                        </section>

                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><Truck className="h-5 w-5 text-blue-600" /> Pickup or delivery?</h2>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                <button type="button" onClick={() => setDeliveryType('pickup')}
                                    className={`rounded-2xl border-2 p-4 text-left transition ${deliveryType === 'pickup' ? 'border-blue-600 bg-blue-50 ring-4 ring-blue-400/15' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
                                    <StoreIcon className="h-6 w-6 text-blue-600" />
                                    <p className="mt-2 font-black">Self pickup</p>
                                    <p className="mt-0.5 text-[13px] font-semibold text-slate-500">{bike.store?.address ?? bike.store?.city}</p>
                                    <p className="mt-2 text-sm font-black text-emerald-600">Free</p>
                                </button>
                                <button type="button" onClick={() => setDeliveryType('delivery')}
                                    className={`rounded-2xl border-2 p-4 text-left transition ${deliveryType === 'delivery' ? 'border-blue-600 bg-blue-50 ring-4 ring-blue-400/15' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
                                    <Home className="h-6 w-6 text-blue-600" />
                                    <p className="mt-2 font-black">Delivery to my location</p>
                                    <p className="mt-0.5 text-[13px] font-semibold text-slate-500">{isCar ? 'Car' : 'Bike'} delivered to your doorstep in {bike.store?.city}</p>
                                    <p className="mt-2 text-sm font-black text-blue-700">+ {inr(bike.store?.delivery_charge)}</p>
                                </button>
                            </div>
                            {deliveryType === 'delivery' && (
                                <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_160px]">
                                    <Field label="Delivery address" error={form.errors.delivery_address}>
                                        <input required value={form.data.delivery_address} onChange={(e) => form.setData('delivery_address', e.target.value)} className="rfx-input" placeholder="House / street / landmark" />
                                    </Field>
                                    <Field label="PIN code" error={form.errors.delivery_pincode}>
                                        <input required value={form.data.delivery_pincode} onChange={(e) => form.setData('delivery_pincode', e.target.value)} className="rfx-input" placeholder="411001" />
                                    </Field>
                                </div>
                            )}
                        </section>

                        {isCar && (
                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><UserRound className="h-5 w-5 text-blue-600" /> Self-drive or with driver?</h2>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                <button type="button" onClick={() => setDriverOption('self_drive')}
                                    className={`rounded-2xl border-2 p-4 text-left transition ${driverOption === 'self_drive' ? 'border-blue-600 bg-blue-50 ring-4 ring-blue-400/15' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
                                    <p className="font-black">Self-drive</p>
                                    <p className="mt-0.5 text-[13px] font-semibold text-slate-500">You drive — licence verified before confirmation.</p>
                                    <p className="mt-2 text-sm font-black text-emerald-600">No extra charge</p>
                                </button>
                                <button type="button" disabled={!terms?.driver_available} onClick={() => setDriverOption('with_driver')}
                                    className={`rounded-2xl border-2 p-4 text-left transition ${driverOption === 'with_driver' ? 'border-blue-600 bg-blue-50 ring-4 ring-blue-400/15' : 'border-slate-200 bg-white hover:border-blue-300'} ${!terms?.driver_available ? 'cursor-not-allowed opacity-50' : ''}`}>
                                    <p className="font-black">With driver</p>
                                    <p className="mt-0.5 text-[13px] font-semibold text-slate-500">{terms?.driver_available ? 'A verified driver for your whole trip.' : 'Driver not available for this car.'}</p>
                                    <p className="mt-2 text-sm font-black text-blue-700">{terms?.driver_available ? `+ ${inr(terms.driver_charge_per_day)}/day` : 'Self-drive only'}</p>
                                </button>
                            </div>
                            {form.errors.driver_option && <p className="rf-error">{form.errors.driver_option}</p>}
                            {terms?.km_per_day ? (
                                <p className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-[13px] font-bold text-blue-900">
                                    {terms.km_per_day} km/day included{quote?.included_km ? ` — ${quote.included_km} km for this ${quote.billed_days}-day trip` : ''}.
                                    Extra km at {inr(terms.extra_km_charge)}/km is settled from the odometer at return.
                                    {bike.fastag_note ? ` ${bike.fastag_note}` : ''}
                                </p>
                            ) : null}
                        </section>
                        )}

                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><FileCheck2 className="h-5 w-5 text-blue-600" /> Your documents</h2>
                            {!user ? (
                                <p className="mt-2 text-sm font-semibold text-slate-500">Aadhaar card and driving licence are required before booking completes — you can upload them right after login.</p>
                            ) : (
                                <div className="mt-3 space-y-2 text-sm font-semibold">
                                    {[['aadhaar', 'Aadhaar card'], ['driving_licence', 'Driving licence']].map(([t, label]) => (
                                        <p key={t} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                                            <span>{label}</span>
                                            {docFor(t)?.has_file
                                                ? <span className="font-black text-emerald-600">Uploaded {docFor(t)?.masked_number ? `· ${docFor(t)?.masked_number}` : ''}</span>
                                                : <span className="font-black text-amber-600">Not uploaded</span>}
                                        </p>
                                    ))}
                                    {!hasDocuments && (
                                        <Link href={`/my/documents?intended=${encodeURIComponent(checkoutUrl)}`} className="rfx-btn bg-[#001233] text-white hover:bg-[#0047ab] mt-1">Upload documents to continue</Link>
                                    )}
                                </div>
                            )}
                        </section>

                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black"><Wallet className="h-5 w-5 text-blue-600" /> Payment</h2>
                            <div className="mt-4 space-y-2.5">
                                {[
                                    ['test', 'Test payment (simulator)', 'For demo/testing, no real money moves. Booking stays pending until the store verifies your documents and confirms.'],
                                    ['pay_at_store', 'Pay at store', 'Reserve now, pay rent + deposit at pickup. Store verifies documents, then confirms.'],
                                    ['razorpay', 'Pay online (Razorpay)', razorpay.configured ? 'UPI, cards and netbanking via Razorpay.' : 'Gateway keys not configured yet by the platform.'],
                                ].map(([value, label, hint]) => (
                                    <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${form.data.payment_method === value ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-blue-300'} ${value === 'razorpay' && !razorpay.configured ? 'cursor-not-allowed opacity-50' : ''}`}>
                                        <input type="radio" name="payment_method" value={value} disabled={value === 'razorpay' && !razorpay.configured}
                                            checked={form.data.payment_method === value} onChange={() => form.setData('payment_method', value)} className="mt-1 accent-[#0047ab]" />
                                        <span><span className="flex items-center gap-2 font-black"><CreditCard className="h-4 w-4 text-blue-600" />{label}</span>
                                        <span className="mt-0.5 block text-[13px] font-semibold text-slate-500">{hint}</span></span>
                                    </label>
                                ))}
                            </div>
                            {form.errors.payment_method && <p className="rf-error">{form.errors.payment_method}</p>}
                        </section>
                    </form>

                    <aside className="rfx-card h-fit overflow-hidden lg:sticky lg:top-24">
                        <div className="rf-han-gradient px-6 py-5 text-white">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-300">{bike.category?.name} pricing · order summary</p>
                            <div className="mt-3 grid grid-cols-3 divide-x divide-white/15 text-center">
                                {[['Hour', bike.category?.hourly_price], ['Day', bike.category?.daily_price], ['Week', bike.category?.weekly_price]].map(([l, v]) => (
                                    <div key={l as string}><p className="text-lg font-black">{inr(v as string)}</p><p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">per {l}</p></div>
                                ))}
                            </div>
                        </div>
                        <div className="p-6 pt-5">
                        {quote ? (
                            <dl className="mt-5 space-y-2.5 text-sm">
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Rent · {quote.duration_hours}h</dt><dd className="font-black">{inr(quote.rent)}</dd></div>
                                <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Best price billed as</dt><dd className="font-bold text-blue-700">{quote.breakdown}</dd></div>
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">{deliveryType === 'delivery' ? 'Delivery charge' : 'Self pickup'}</dt><dd className="font-bold">{quote.delivery_charge ? inr(quote.delivery_charge) : 'Free'}</dd></div>
                                {(quote.driver_charge ?? 0) > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver · {quote.billed_days} day{(quote.billed_days ?? 1) > 1 ? 's' : ''}</dt><dd className="font-bold">{inr(quote.driver_charge)}</dd></div>}
                                {quote.included_km ? <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Included km</dt><dd className="font-extrabold text-[#0047ab]">{quote.included_km} km · extra {inr(quote.extra_km_charge)}/km</dd></div> : null}
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-bold">{inr(quote.deposit)}</dd></div>
                                <div className="flex justify-between border-t border-slate-100 pt-3 text-base"><dt className="font-black">Total payable</dt><dd className="font-black text-[#0047ab]">{inr(quote.total)}</dd></div>
                            </dl>
                        ) : <p className="mt-4 text-sm font-semibold text-slate-500">Pick a valid trip window to see the price.</p>}

                        {!user ? (
                            <div className="mt-5 space-y-2.5">
                                <Link href={`/login?intended=${encodeURIComponent(checkoutUrl)}`} className="rfx-btn rfx-btn-primary w-full !py-3.5">Login to complete booking</Link>
                                <Link href={`/register?intended=${encodeURIComponent(checkoutUrl)}`} className="rfx-btn rfx-btn-outline w-full !py-3">New here? Create account</Link>
                                <p className="text-center text-xs font-semibold text-slate-400">Browsing is free — login is needed only at checkout.</p>
                            </div>
                        ) : user.role !== 'customer' ? (
                            <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">You are signed in as {user.role.replace('_', ' ')}. Customer booking needs a customer account.</p>
                        ) : (
                            <button onClick={submit} disabled={form.processing || !quote || tooLong || available === false}
                                className="rfx-btn rfx-btn-primary mt-5 w-full !py-3.5">
                                {form.processing ? 'Booking…' : hasDocuments ? `Confirm booking · ${quote ? inr(quote.total) : ''}` : 'Upload documents to book'}
                            </button>
                        )}
                        <p className="mt-3 flex items-start gap-2 text-xs font-semibold leading-relaxed text-slate-500">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                            Free cancellation up to {settings.cancel_free_hours} hours before pickup. Deposit refunded after trip-end inspection, minus extra hours{isCar ? ', extra km' : ''} or damage if any.
                        </p>
                        </div>
                    </aside>
                </div>
            </div>
        </PublicLayout>
    );
}
