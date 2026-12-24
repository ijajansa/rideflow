import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft, BadgeCheck, CalendarClock, ChevronRight, Cog, Fuel, Gauge, HardHat, IdCard,
    Leaf, Luggage, MapPin, Navigation, ShieldCheck, Snowflake, Truck, UserRound, Users, Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, ComplianceIcons, VehicleBadge, vehiclePath } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Bike, SharedProps } from '@/types';
import { BikeCard } from './home';

interface Quote { weeks: number; days: number; hours: number; rent: number; deposit: number; total_with_deposit: number; breakdown: string; duration_hours: number }

const dtLocal = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function BikeDetail({ bike, quote, hours, maxHours, similar }: { bike: Bike; quote: Quote; hours: number; maxHours: number; similar: Bike[] }) {
    const { auth, settings } = usePage<SharedProps>().props;
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(10, 0, 0, 0);
    const [startsAt, setStartsAt] = useState(dtLocal(tomorrow));
    const [endsAt, setEndsAt] = useState(dtLocal(new Date(tomorrow.getTime() + hours * 3600000)));
    const [deliveryType, setDeliveryType] = useState('pickup');
    const [driverOption, setDriverOption] = useState('self_drive');
    const isCar = bike.vehicle_type === 'car';
    const terms = bike.rental_terms;
    const bookUrl = `${vehiclePath(bike)}/book?starts_at=${encodeURIComponent(startsAt)}&ends_at=${encodeURIComponent(endsAt)}&delivery_type=${deliveryType}&driver_option=${driverOption}`;
    const c = bike.category!;
    const available = bike.status === 'available';
    const windowHours = useMemo(() => Math.max(0, Math.ceil((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 3600000)), [startsAt, endsAt]);
    const tooLong = windowHours > maxHours;
    const invalid = windowHours < 1 || tooLong;

    // Live best-price estimate for the chosen window (server confirms at checkout).
    const estimate = useMemo(() => {
        if (windowHours < 1) return null;
        const hp = Number(c.hourly_price), dp = Number(c.daily_price), wp = Number(c.weekly_price);
        let best: any = null;
        for (let w = 0; w <= Math.ceil(windowHours / 168); w++)
            for (let d = 0; d <= Math.ceil(Math.max(0, windowHours - w * 168) / 24); d++) {
                const h = Math.max(0, windowHours - w * 168 - d * 24);
                const rent = w * wp + d * dp + h * hp;
                if (!best || rent < best.rent - 0.001) best = { weeks: w, days: d, hours: h, rent };
            }
        const breakdown = [[best.weeks, 'week'], [best.days, 'day'], [best.hours, 'hour']]
            .filter(([n]) => Number(n) > 0).map(([n, u]) => `${n} ${u}${Number(n) > 1 ? 's' : ''}`).join(' + ');
        const delivery = deliveryType === 'delivery' ? Number(bike.store?.delivery_charge ?? 0) : 0;
        const billedDays = Math.max(1, Math.ceil(windowHours / 24));
        const driver = driverOption === 'with_driver' && terms?.driver_available ? billedDays * terms.driver_charge_per_day : 0;
        const includedKm = terms?.km_per_day ? billedDays * terms.km_per_day : null;
        return { ...best, breakdown, delivery, driver, billedDays, includedKm, total: best.rent + Number(c.deposit_amount) + delivery + driver };
    }, [windowHours, c, deliveryType, bike.store, driverOption, terms]);

    const specs: [string, string][] = isCar ? [
        ['Category', c.name], ['Model', bike.model ?? '—'], ['Year', String(bike.year ?? '—')],
        ['Seats', `${bike.seats ?? 5} · ${bike.ac ? 'AC' : 'Non-AC'}`], ['Fuel', titleCase(bike.fuel)],
        ['Transmission', titleCase(bike.transmission)], ['Luggage', `${bike.luggage_bags ?? 0} bags · ${bike.doors ?? 4} doors`],
        ['Included km', terms?.km_per_day ? `${terms.km_per_day} km/day · extra ${inr(terms.extra_km_charge)}/km` : 'Unlimited'],
        ['Driver', terms?.driver_available ? `Available · ${inr(terms.driver_charge_per_day)}/day` : 'Self-drive only'],
        ['Odometer', `${bike.odometer.toLocaleString('en-IN')} km`], ['Registration', bike.registration_number],
        ...(bike.fastag_note ? [['FASTag / tolls', bike.fastag_note] as [string, string]] : []),
    ] : [
        ['Category', c.name], ['Model', bike.model ?? '—'], ['Year', String(bike.year ?? '—')],
        ['Fuel', titleCase(bike.fuel)], ['Transmission', titleCase(bike.transmission)],
        ['Engine', bike.cc ? `${bike.cc} cc` : 'Electric motor'], ['Odometer', `${bike.odometer.toLocaleString('en-IN')} km`],
        ['Registration', bike.registration_number],
    ];
    const complianceRows = bike.compliance ? [
        { icon: Leaf, label: 'PUC certificate', item: bike.compliance.puc },
        { icon: ShieldCheck, label: 'Insurance', item: bike.compliance.insurance },
        { icon: IdCard, label: isCar ? 'Car RC' : 'Bike RC', item: bike.compliance.rc },
    ] : [];
    const complianceWord = (s: string) => s === 'valid' ? 'Valid' : s === 'expiring' ? 'Expiring soon' : s === 'expired' ? 'Expired' : 'Not recorded';
    const complianceTone = (s: string) => s === 'valid' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
        : s === 'expiring' ? 'bg-amber-50 text-amber-700 ring-amber-200'
        : s === 'expired' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-slate-50 text-slate-500 ring-slate-200';
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${bike.store?.name ?? ''} ${bike.store?.address ?? bike.store?.city ?? ''}`)}`;

    return (
        <PublicLayout>
            <Head title={`${bike.name} on rent in ${bike.store?.city}`} />
            <div className="rfx-wrap pb-4 pt-6">
                <nav className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-500" aria-label="Breadcrumb">
                    <Link href={`/?vehicle=${bike.vehicle_type ?? 'bike'}#bikes`} className="flex items-center gap-1.5 text-[#0047ab] hover:underline"><ArrowLeft className="h-4 w-4" /> All {isCar ? 'cars' : 'bikes'}</Link>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                    <Link href={`/?vehicle=${bike.vehicle_type ?? 'bike'}&city=${encodeURIComponent(bike.store?.city ?? '')}#bikes`} className="hover:text-[#0047ab]">{bike.store?.city}</Link>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                    <span className="text-slate-800">{bike.name}</span>
                </nav>

                <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1.25fr_.75fr]">
                    <div className="min-w-0">
                        <div className="relative overflow-hidden rounded-[26px] ring-1 ring-slate-200/70">
                            <img src={bike.image_url} alt={bike.name} className="aspect-[16/10] w-full object-cover" />
                            <span className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#001233]/65 to-transparent" />
                            <span className="absolute left-4 top-4 flex gap-1.5"><Badge value={bike.status} /><VehicleBadge type={bike.vehicle_type} /></span>
                            <span className="absolute right-4 top-4 rounded-full bg-white/92 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0047ab] backdrop-blur">{c.name}</span>
                            <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                                {(isCar ? [
                                    [Users, `${bike.seats ?? 5} seats`],
                                    ...(bike.ac ? [[Snowflake, 'AC']] : []),
                                    [Fuel, titleCase(bike.fuel)],
                                    [Cog, titleCase(bike.transmission)],
                                    [Luggage, `${bike.luggage_bags ?? 0} bags`],
                                ] : [
                                    [Fuel, bike.fuel === 'electric' ? 'Electric' : `${bike.cc}cc petrol`],
                                    [Cog, titleCase(bike.transmission)],
                                    [Gauge, `${bike.odometer.toLocaleString('en-IN')} km`],
                                    [HardHat, 'Helmet included'],
                                ]).map(([Icon, label]: any) => (
                                    <span key={label} className="flex items-center gap-1.5 rounded-full bg-[#001233]/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                                        <Icon className="h-3.5 w-3.5 text-blue-300" /> {label}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h1 className="text-3xl font-black tracking-tight text-[#001233] sm:text-4xl">{bike.name}</h1>
                                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-500">
                                    <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#0047ab]" /> {bike.store?.name} · {bike.store?.city}</span>
                                    <span>{bike.year} · {bike.model}</span>
                                </p>
                            </div>
                            <ComplianceIcons compliance={bike.compliance} />
                        </div>
                        {bike.description && <p className="mt-4 max-w-2xl leading-relaxed text-slate-600">{bike.description}</p>}

                        <section className="rfx-card mt-7 p-6">
                            <h2 className="text-lg font-black tracking-tight">Specifications</h2>
                            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                                {specs.map(([k, v]) => (
                                    <div key={k} className="rounded-2xl bg-slate-50 px-4 py-3">
                                        <dt className="text-[10px] font-extrabold uppercase tracking-[.12em] text-slate-400">{k}</dt>
                                        <dd className="mt-0.5 font-extrabold text-slate-800">{v}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section className="rfx-card mt-5 p-6">
                            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight"><ShieldCheck className="h-5 w-5 text-[#0047ab]" /> Compliance, checked</h2>
                            <p className="mt-1 text-sm text-slate-500">Every RideFlow {isCar ? 'car' : 'bike'} carries valid documents. Green is valid, amber expires within 30 days, red is expired.</p>
                            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                                {complianceRows.map(({ icon: Icon, label, item }) => (
                                    <li key={label} className={`rounded-2xl px-4 py-3.5 ring-1 ${complianceTone(item.status)}`}>
                                        <span className="flex items-center gap-2 font-extrabold"><Icon className="h-4 w-4" /> {label}</span>
                                        <span className="mt-1 block text-sm font-bold">{complianceWord(item.status)}{item.expiry ? ` · till ${new Date(item.expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="rfx-card mt-5 flex flex-wrap items-center justify-between gap-4 p-6">
                            <div>
                                <h2 className="text-lg font-black tracking-tight">{bike.store?.name}</h2>
                                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-500">
                                    <MapPin className="h-4 w-4 text-[#0047ab]" /> {bike.store?.address ?? bike.store?.city}
                                </p>
                                <p className="mt-1 text-sm font-semibold text-slate-500">Self-pickup free · delivery in {bike.store?.city} for {inr(bike.store?.delivery_charge)}</p>
                            </div>
                            <a href={mapsUrl} target="_blank" rel="noreferrer" className="rfx-btn rfx-btn-outline">
                                <Navigation className="h-4 w-4" /> Open in Google Maps
                            </a>
                        </section>
                    </div>

                    {/* Booking card */}
                    <aside className="rfx-card overflow-hidden lg:sticky lg:top-24">
                        <div className="rf-han-gradient px-6 py-5 text-white">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-300">{c.name} pricing · same at every store</p>
                            <div className="mt-3 grid grid-cols-3 divide-x divide-white/15 text-center">
                                {[['Hour', c.hourly_price], ['Day', c.daily_price], ['Week', c.weekly_price]].map(([l, v]) => (
                                    <div key={l as string}>
                                        <p className="text-xl font-black tracking-tight">{inr(v as string)}</p>
                                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">per {l}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="p-6">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="block"><span className="rfx-label">Pickup</span>
                                    <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="rfx-input" /></label>
                                <label className="block"><span className="rfx-label">Return · max {settings.max_booking_days} days</span>
                                    <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="rfx-input" /></label>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Handover">
                                <button type="button" onClick={() => setDeliveryType('pickup')}
                                    className={`rounded-2xl border-2 px-3 py-3 text-sm font-extrabold transition ${deliveryType === 'pickup' ? 'border-[#0047ab] bg-blue-50 text-[#00285e]' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                                    Self pickup<span className="block text-xs font-bold text-emerald-600">Free</span>
                                </button>
                                <button type="button" onClick={() => setDeliveryType('delivery')}
                                    className={`rounded-2xl border-2 px-3 py-3 text-sm font-extrabold transition ${deliveryType === 'delivery' ? 'border-[#0047ab] bg-blue-50 text-[#00285e]' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                                    Delivery<span className="block text-xs font-bold text-[#0047ab]">+ {inr(bike.store?.delivery_charge)}</span>
                                </button>
                            </div>
                            {isCar && (
                                <div className="mt-3">
                                    <p className="rfx-label">Self-drive or with driver?</p>
                                    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Driver option">
                                        <button type="button" onClick={() => setDriverOption('self_drive')}
                                            className={`rounded-2xl border-2 px-3 py-3 text-sm font-extrabold transition ${driverOption === 'self_drive' ? 'border-[#0047ab] bg-blue-50 text-[#00285e]' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                                            Self-drive<span className="block text-xs font-bold text-emerald-600">You drive</span>
                                        </button>
                                        <button type="button" disabled={!terms?.driver_available} onClick={() => setDriverOption('with_driver')}
                                            className={`rounded-2xl border-2 px-3 py-3 text-sm font-extrabold transition ${driverOption === 'with_driver' ? 'border-[#0047ab] bg-blue-50 text-[#00285e]' : 'border-slate-200 text-slate-600 hover:border-blue-300'} ${!terms?.driver_available ? 'cursor-not-allowed opacity-50' : ''}`}>
                                            With driver<span className="block text-xs font-bold text-[#0047ab]">{terms?.driver_available ? `+ ${inr(terms.driver_charge_per_day)}/day` : 'Not available'}</span>
                                        </button>
                                    </div>
                                    {terms?.km_per_day ? <p className="mt-2.5 rounded-xl bg-blue-50 px-3.5 py-2.5 text-[13px] font-bold text-blue-900">{terms.km_per_day} km/day included{estimate?.includedKm ? ` · ${estimate.includedKm} km for this trip` : ''} · extra km {inr(terms.extra_km_charge)}/km, settled from the odometer at return.</p> : null}
                                    {bike.fastag_note && <p className="mt-2 text-xs font-semibold text-slate-500">{bike.fastag_note}</p>}
                                </div>
                            )}
                            {invalid && (
                                <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                                    {tooLong ? `Maximum booking is ${settings.max_booking_days} days (1 month).` : 'Return must be after pickup.'}
                                </p>
                            )}
                            {estimate && !invalid && (
                                <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                                    <div className="flex justify-between"><dt className="font-semibold text-slate-500">Rent · {windowHours}h</dt><dd className="font-black">{inr(estimate.rent)}</dd></div>
                                    <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Best price billed as</dt><dd className="font-extrabold text-[#0047ab]">{estimate.breakdown}</dd></div>
                                    <div className="flex justify-between"><dt className="font-semibold text-slate-500">{deliveryType === 'delivery' ? 'Delivery charge' : 'Self pickup'}</dt><dd className="font-bold">{estimate.delivery ? inr(estimate.delivery) : 'Free'}</dd></div>
                                    {estimate.driver > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver · {estimate.billedDays} day{estimate.billedDays > 1 ? 's' : ''}</dt><dd className="font-bold">{inr(estimate.driver)}</dd></div>}
                                    <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-bold">{inr(c.deposit_amount)}</dd></div>
                                    <div className="flex justify-between border-t border-slate-100 pt-3 text-base"><dt className="font-black">Payable at booking</dt><dd className="font-black text-[#0047ab]">{inr(estimate.total)}</dd></div>
                                </dl>
                            )}
                            {available ? (
                                <Link href={invalid ? '#' : bookUrl} aria-disabled={invalid}
                                    className={`rfx-btn rfx-btn-primary mt-5 w-full !py-3.5 ${invalid ? 'pointer-events-none opacity-50' : ''}`}>
                                    <CalendarClock className="h-4 w-4" /> {auth.user ? `Book this ${isCar ? 'car' : 'bike'}` : `Book this ${isCar ? 'car' : 'bike'} — login at checkout`}
                                </Link>
                            ) : (
                                <button disabled className="rfx-btn mt-5 w-full bg-slate-200 !py-3.5 text-slate-500">Currently {titleCase(bike.status)}</button>
                            )}
                            <ul className="mt-4 space-y-2 text-[13px] font-semibold text-slate-500">
                                <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> Free cancellation up to {settings.cancel_free_hours}h before pickup</li>
                                <li className="flex gap-2"><Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#0047ab]" /> Deposit refunded after trip-end inspection</li>
                                <li className="flex gap-2"><Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#0047ab]" /> Aadhaar + driving licence required before booking completes</li>
                            </ul>
                        </div>
                    </aside>
                </div>

                {similar.length > 0 && (
                    <section className="mt-16">
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">Keep exploring</p>
                        <h2 className="rfx-h2 mt-3">More {c.name.toLowerCase()} {isCar ? 'cars' : 'bikes'} to {isCar ? 'drive' : 'ride'}</h2>
                        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{similar.map((b) => <BikeCard key={b.id} bike={b} />)}</div>
                    </section>
                )}
            </div>
        </PublicLayout>
    );
}
