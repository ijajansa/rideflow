import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight, BadgeCheck, CalendarClock, ChevronDown, Clock3, FileCheck2, Fuel, Gauge,
    KeyRound, MapPin, Quote, Search, ShieldCheck, Sparkles, Star, Truck, Wallet, X,
} from 'lucide-react';
import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import type { Bike, Category, Paginator, SharedProps } from '@/types';

const categoryImage = (slug?: string) => `/images/bikes/${['scooter', 'commuter', 'sports', 'cruiser', 'electric'].includes(slug ?? '') ? slug : 'default'}.jpg`;
const cityImages: Record<string, string> = {
    Pune: '/images/bikes/cruiser.jpg', Bengaluru: '/images/bikes/sports.jpg', Hyderabad: '/images/bikes/scooter.jpg',
};

export function BikeCard({ bike, dates }: { bike: Bike; dates?: { starts_at?: string; ends_at?: string } }) {
    const c = bike.category!;
    const bookQuery = dates?.starts_at && dates?.ends_at
        ? `?starts_at=${encodeURIComponent(dates.starts_at)}&ends_at=${encodeURIComponent(dates.ends_at)}` : '';
    const available = bike.status === 'available';
    return (
        <article className="rfx-card rfx-card-hover group flex flex-col overflow-hidden">
            <Link href={`/bikes/${bike.id}`} className="relative block overflow-hidden">
                <img src={bike.image_url} alt={bike.name} loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.06]" />
                <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#001233]/55 to-transparent" />
                <span className="absolute left-3.5 top-3.5"><Badge value={bike.status} /></span>
                <span className="absolute right-3.5 top-3.5 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0047ab] backdrop-blur">{c.name}</span>
                <span className="absolute bottom-3 left-3.5 flex items-center gap-1.5 text-[13px] font-bold text-white">
                    <MapPin className="h-4 w-4 text-blue-300" /> {bike.store?.city} · {bike.store?.name?.split('—')[0]?.trim()}
                </span>
            </Link>
            <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                    <Link href={`/bikes/${bike.id}`} className="min-w-0 flex-1 text-[19px] font-black leading-snug tracking-tight text-[#001233] hover:text-[#0047ab]">{bike.name}</Link>
                    <ComplianceIcons compliance={bike.compliance} size="sm" />
                </div>
                <p className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1"><Fuel className="h-3.5 w-3.5 text-blue-600" />{bike.fuel === 'electric' ? 'Electric' : `${bike.cc ?? ''}cc petrol`}</span>
                    <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5 text-blue-600" />{bike.odometer.toLocaleString('en-IN')} km</span>
                    <span>{bike.year} · {bike.transmission}</span>
                </p>
                <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
                    <div>
                        <p className="text-[26px] font-black leading-none tracking-tight text-[#001233]">{inr(c.daily_price)}<span className="text-sm font-bold text-slate-400">/day</span></p>
                        <p className="mt-1.5 text-xs font-bold text-slate-500">{inr(c.hourly_price)}/hr · {inr(c.weekly_price)}/week</p>
                    </div>
                    <p className="text-right text-xs font-bold leading-snug text-slate-400">Refundable<br />deposit <span className="text-sm font-black text-slate-700">{inr(c.deposit_amount)}</span></p>
                </div>
                <div className="mt-4 flex gap-2">
                    <Link href={`/bikes/${bike.id}`} className="rfx-btn rfx-btn-outline flex-1 !px-4 !py-2.5">Details</Link>
                    {available
                        ? <Link href={`/bikes/${bike.id}/book${bookQuery}`} className="rfx-btn rfx-btn-primary flex-1 !px-4 !py-2.5">Book now <ArrowRight className="h-4 w-4" /></Link>
                        : <span className="rfx-btn flex-1 cursor-not-allowed bg-slate-100 !px-4 !py-2.5 text-slate-400">Not available</span>}
                </div>
            </div>
        </article>
    );
}

interface HomeProps {
    bikes: Paginator<Bike>; cities: string[];
    cityCounts: { city: string; total: number }[];
    categories: (Category & { bikes_count?: number })[];
    filters: { city?: string; category?: string; q?: string; starts_at?: string; ends_at?: string; sort?: string };
    stats: { bikes: number; total_bikes: number; stores: number; cities: number; from_hourly: number };
}

const dtLocal = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function Home({ bikes, cities, cityCounts, categories, filters, stats }: HomeProps) {
    const { settings } = usePage<SharedProps>().props;
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(10, 0, 0, 0);
    const dayAfter = new Date(tomorrow); dayAfter.setDate(dayAfter.getDate() + 1);
    const [q, setQ] = useState(filters.q ?? '');
    const [city, setCity] = useState(filters.city ?? '');
    const [startsAt, setStartsAt] = useState(filters.starts_at ?? dtLocal(tomorrow));
    const [endsAt, setEndsAt] = useState(filters.ends_at ?? dtLocal(dayAfter));
    const invalidWindow = new Date(endsAt).getTime() <= new Date(startsAt).getTime();

    const go = (params: Record<string, string | undefined>) => {
        router.get('/', params, {
            preserveScroll: true,
            onFinish: () => document.getElementById('bikes')?.scrollIntoView({ behavior: 'smooth' }),
        });
    };
    const search = () => {
        if (invalidWindow) return;
        go({ q: q || undefined, city: city || undefined, category: filters.category || undefined, starts_at: startsAt, ends_at: endsAt, sort: filters.sort });
    };
    const hasFilters = Boolean(filters.city || filters.category || filters.q);
    const minDaily = Math.min(...categories.map((c) => Number(c.daily_price)));

    return (
        <PublicLayout>
            <Head title="Rent bikes by the hour, day or week">
                <meta name="description" content={`Rent bikes by the hour, day or week in ${cities.join(', ')} — from ${inr(stats.from_hourly)}/hour, best-price billing, refundable deposit, doorstep delivery.`} />
                <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/` : '/'} />
                <script type="application/ld+json">{JSON.stringify({
                    '@context': 'https://schema.org',
                    '@graph': [
                        { '@type': 'Organization', name: 'RideFlow Rentals', url: typeof window !== 'undefined' ? window.location.origin : '',
                          logo: typeof window !== 'undefined' ? `${window.location.origin}/icons/icon-512.png` : '',
                          contactPoint: { '@type': 'ContactPoint', telephone: settings.support_phone, contactType: 'customer support', areaServed: 'IN' } },
                        { '@type': 'WebSite', name: 'RideFlow Rentals', url: typeof window !== 'undefined' ? window.location.origin : '' },
                        { '@type': 'FAQPage', mainEntity: [
                            ['What documents do I need?', 'Aadhaar card and a valid driving licence. Upload once; the store verifies them before confirming your first booking.'],
                            ['How does pricing work?', `Pick any window from 1 hour to ${settings.max_booking_days} days. We bill the cheapest combination of weekly, daily and hourly rates, plus a refundable deposit shown upfront.`],
                            ['When do I get my deposit back?', 'After trip-end inspection. Extra hours or damage (if any) are deducted with a clear breakup; the balance is refunded.'],
                            ['Can the bike be delivered to me?', "Yes — choose delivery at checkout for the store's delivery charge, or self-pickup free from the store."],
                        ].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
                    ],
                })}</script>
            </Head>

            {/* ---------- Hero ---------- */}
            <section className="relative overflow-hidden bg-[#001233] text-white">
                <img src="/images/bikes/cruiser.jpg" fetchPriority="high" alt="Royal Enfield cruiser available on RideFlow"
                    className="absolute inset-0 h-full w-full object-cover object-[72%_center] opacity-90" />
                <div className="rfx-hero-overlay absolute inset-0" />
                <div className="rfx-hero-fade absolute inset-0" />
                <div className="rfx-dots pointer-events-none absolute -left-10 top-10 h-64 w-64 opacity-60" />
                <div className="rfx-wrap relative pb-36 pt-14 sm:pt-20 lg:pb-44 lg:pt-24">
                    <p className="rfx-eyebrow bg-white/12 text-blue-200 ring-1 ring-white/25 backdrop-blur">
                        <span className="rfx-live-dot h-2 w-2 rounded-full bg-emerald-400" />
                        {stats.bikes} bikes ready to ride · {stats.cities} cities · from {inr(stats.from_hourly)}/hour
                    </p>
                    <h1 className="rfx-h1 mt-6 max-w-3xl">Rent a bike.<br /><span className="rf-han-text-gradient">Own the road.</span></h1>
                    <p className="mt-5 max-w-xl text-base leading-relaxed text-blue-100/90 sm:text-lg">
                        Scooters for the city run, cruisers for the highway, electrics for the silent glide —
                        from verified local stores, with honest hourly, daily and weekly pricing.
                    </p>
                    <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-bold text-white">
                        {['No login to browse', 'Best-price billing', 'Helmet included', 'Refundable deposit'].map((t) => (
                            <li key={t} className="flex items-center gap-2"><BadgeCheck className="h-[18px] w-[18px] text-emerald-400" /> {t}</li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* ---------- Search card (overlaps hero) ---------- */}
            <div className="rfx-wrap relative z-10 -mt-28 lg:-mt-32">
                <form onSubmit={(e) => { e.preventDefault(); search(); }}
                    className="rounded-[24px] bg-white p-4 shadow-[0_32px_64px_-20px_rgba(0,18,51,.45)] ring-1 ring-slate-200/60 sm:p-5">
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1.1fr_1.1fr_auto]">
                        <label className="block">
                            <span className="rfx-label">Search bike</span>
                            <span className="relative block">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Activa, Duke, Classic 350…"
                                    className="rfx-input !pl-10" />
                            </span>
                        </label>
                        <label className="block">
                            <span className="rfx-label">City</span>
                            <select value={city} onChange={(e) => setCity(e.target.value)} className="rfx-input">
                                <option value="">All cities</option>
                                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </label>
                        <label className="block">
                            <span className="rfx-label">Pickup</span>
                            <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="rfx-input" />
                        </label>
                        <label className="block">
                            <span className="rfx-label">Return · max {settings.max_booking_days} days</span>
                            <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="rfx-input" />
                        </label>
                        <button disabled={invalidWindow} className="rfx-btn rfx-btn-primary self-end !px-7 !py-[13px] md:col-span-2 xl:col-span-1">
                            <Search className="h-4 w-4" /> Search bikes
                        </button>
                    </div>
                    {invalidWindow
                        ? <p className="mt-3 text-sm font-bold text-red-600">Return must be after pickup — please fix the dates.</p>
                        : <p className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
                            <Sparkles className="h-3.5 w-3.5 text-[#0047ab]" />
                            We always bill the cheapest mix of weeks + days + hours for your window. Login only at checkout.
                        </p>}
                </form>

                <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                        [`${stats.bikes}`, 'Bikes available now'],
                        [`${stats.stores}`, 'Verified local stores'],
                        [`${stats.cities}`, 'Cities served'],
                        [inr(stats.from_hourly), 'Starting price / hour'],
                    ].map(([v, l]) => (
                        <div key={l} className="rfx-card px-5 py-4 text-center sm:text-left">
                            <dd className="text-[26px] font-black leading-none tracking-tight text-[#001233]">{v}</dd>
                            <dt className="mt-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-400">{l}</dt>
                        </div>
                    ))}
                </dl>
            </div>

            {/* ---------- Categories ---------- */}
            <section id="categories" className="rfx-wrap scroll-mt-28 pt-16">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">Categories</p>
                        <h2 className="rfx-h2 mt-3">Pick your kind of ride</h2>
                    </div>
                    <p className="rfx-sub max-w-sm">One honest price per category — set by the platform, same at every store.</p>
                </div>
                <div className="no-scrollbar -mx-4 mt-7 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
                    {categories.map((c) => (
                        <button key={c.id} onClick={() => go({ category: String(c.id), city: filters.city, starts_at: filters.starts_at, ends_at: filters.ends_at })}
                            className={`group relative w-[210px] shrink-0 overflow-hidden rounded-[20px] text-left ring-1 transition sm:w-auto ${String(filters.category) === String(c.id) ? 'ring-4 ring-[#0047ab]' : 'ring-slate-200/70 hover:ring-[#0047ab]/50'}`}>
                            <img src={categoryImage(c.slug)} alt={c.name} loading="lazy" className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.07] sm:aspect-[4/5]" />
                            <span className="absolute inset-0 bg-gradient-to-t from-[#001233]/92 via-[#001233]/25 to-transparent" />
                            <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                                <span className="block text-lg font-black tracking-tight">{c.name}</span>
                                <span className="mt-0.5 block text-[13px] font-bold text-blue-200">{c.bikes_count ?? 0} bikes · from {inr(c.daily_price)}/day</span>
                            </span>
                        </button>
                    ))}
                </div>
            </section>

            {/* ---------- Listing ---------- */}
            <section id="bikes" className="rfx-wrap scroll-mt-28 pt-16">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">Fleet</p>
                        <h2 className="rfx-h2 mt-3">{filters.city ? `Bikes in ${filters.city}` : 'Bikes near you'}</h2>
                        <p className="rfx-sub mt-1.5">{bikes.total} bike{bikes.total === 1 ? '' : 's'} from {stats.stores} stores · PUC, insurance & RC status on every card</p>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-600">
                        Sort
                        <select value={filters.sort ?? 'recommended'}
                            onChange={(e) => go({ city: filters.city, category: filters.category, q: filters.q, starts_at: filters.starts_at, ends_at: filters.ends_at, sort: e.target.value })}
                            className="rfx-input !w-auto !py-2.5">
                            <option value="recommended">Recommended</option>
                            <option value="price_low">Price: low to high</option>
                            <option value="price_high">Price: high to low</option>
                            <option value="newest">Newest first</option>
                        </select>
                    </label>
                </div>

                <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                    <button onClick={() => go({ starts_at: filters.starts_at, ends_at: filters.ends_at })}
                        className={`rfx-chip ${!hasFilters ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>All bikes</button>
                    {categories.map((c) => (
                        <button key={c.id} onClick={() => go({ category: String(c.id), city: filters.city, starts_at: filters.starts_at, ends_at: filters.ends_at })}
                            className={`rfx-chip ${String(filters.category) === String(c.id) ? 'bg-[#0047ab] text-white shadow-[0_10px_24px_-10px_rgba(0,71,171,.8)]' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                            {c.name} · {inr(c.daily_price)}/day
                        </button>
                    ))}
                    {filters.city && (
                        <button onClick={() => go({ category: filters.category, starts_at: filters.starts_at, ends_at: filters.ends_at })}
                            className="rfx-chip bg-blue-50 text-[#0047ab] ring-1 ring-blue-200">
                            <MapPin className="h-3.5 w-3.5" /> {filters.city} <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                    {filters.q && (
                        <button onClick={() => go({ city: filters.city, category: filters.category, starts_at: filters.starts_at, ends_at: filters.ends_at })}
                            className="rfx-chip bg-blue-50 text-[#0047ab] ring-1 ring-blue-200">“{filters.q}” <X className="h-3.5 w-3.5" /></button>
                    )}
                </div>

                {bikes.data.length === 0 ? (
                    <div className="rfx-card mt-6">
                        <Empty text="No bikes match that search yet — try another city or category." />
                        <p className="pb-8 text-center"><button onClick={() => go({})} className="rfx-btn rfx-btn-primary">Show all bikes</button></p>
                    </div>
                ) : (
                    <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                        {bikes.data.map((b) => <BikeCard key={b.id} bike={b} dates={filters} />)}
                    </div>
                )}
                <div className="rfx-card mt-6"><Pagination paginator={bikes} label="bikes" /></div>
            </section>

            {/* ---------- How it works ---------- */}
            <section id="how" className="rfx-wrap scroll-mt-28 pt-20">
                <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">How it works</p>
                <h2 className="rfx-h2 mt-3 max-w-2xl">From browsing to riding in four simple steps</h2>
                <ol className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                        [Search, 'Pick your bike', 'Browse by city and category without login. Hourly, daily, weekly price and deposit are all upfront.'],
                        [CalendarClock, 'Book your window', `From 1 hour to ${settings.max_booking_days} days. Best-price billing picks the cheapest week/day/hour mix automatically.`],
                        [FileCheck2, 'Verify & confirm', 'Upload Aadhaar + driving licence once. The store verifies them and confirms your booking.'],
                        [KeyRound, 'Ride & return', 'Self-pickup or doorstep delivery. Add 4 trip photos at start and return — deposit settles right after.'],
                    ].map(([Icon, title, text]: any, i: number) => (
                        <li key={title} className="rfx-card rfx-card-hover relative overflow-hidden p-6">
                            <span className="absolute -right-2 -top-4 text-[76px] font-black leading-none text-blue-50">{i + 1}</span>
                            <span className="relative grid h-12 w-12 place-items-center rounded-2xl rf-han-gradient-soft text-white shadow-[0_12px_24px_-10px_rgba(0,71,171,.8)]"><Icon className="h-6 w-6" /></span>
                            <h3 className="relative mt-4 text-lg font-black tracking-tight">{title}</h3>
                            <p className="relative mt-1.5 text-sm leading-relaxed text-slate-500">{text}</p>
                        </li>
                    ))}
                </ol>
            </section>

            {/* ---------- Popular cities ---------- */}
            <section id="cities" className="rfx-wrap scroll-mt-28 pt-20">
                <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">Popular cities</p>
                <h2 className="rfx-h2 mt-3">Where India is riding</h2>
                <div className="mt-7 grid gap-4 md:grid-cols-3">
                    {cityCounts.map(({ city: c, total }) => (
                        <Link key={c} href={`/bike-rental/${c.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            className="group relative block overflow-hidden rounded-[24px] ring-1 ring-slate-200/70">
                            <img src={cityImages[c] ?? '/images/bikes/default.jpg'} alt={`Bike rental in ${c}`} loading="lazy"
                                className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.06]" />
                            <span className="absolute inset-0 bg-gradient-to-t from-[#001233]/92 via-[#001233]/20 to-transparent" />
                            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-white">
                                <span>
                                    <span className="block text-2xl font-black tracking-tight">{c}</span>
                                    <span className="mt-0.5 block text-sm font-bold text-blue-200">{total} bikes · from {inr(minDaily)}/day</span>
                                </span>
                                <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#0047ab] transition group-hover:translate-x-1"><ArrowRight className="h-5 w-5" /></span>
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* ---------- Trust / best-price band ---------- */}
            <section className="rfx-wrap pt-20">
                <div className="rf-han-gradient relative overflow-hidden rounded-[28px] px-6 py-10 text-white sm:px-10 sm:py-12">
                    <div className="rfx-dots pointer-events-none absolute -right-8 -top-8 h-56 w-56 opacity-50" />
                    <div className="relative grid items-center gap-10 lg:grid-cols-2">
                        <div>
                            <p className="rfx-eyebrow bg-white/12 text-blue-200 ring-1 ring-white/25">Why RideFlow</p>
                            <h2 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-4xl">Honest pricing,<br />checked bikes, zero surprises.</h2>
                            <ul className="mt-6 space-y-3.5 text-[15px] font-semibold text-blue-100">
                                {[
                                    [ShieldCheck, 'PUC · Insurance · RC icons on every bike — green means valid.'],
                                    [Wallet, 'Deposit is refundable and settled with a clear breakup after your trip.'],
                                    [Truck, 'Doorstep delivery in the city, or free self-pickup from the store.'],
                                    [Clock3, `Free cancellation up to ${settings.cancel_free_hours} hours before pickup.`],
                                ].map(([Icon, text]: any) => (
                                    <li key={text} className="flex gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-300" /> {text}</li>
                                ))}
                            </ul>
                        </div>
                        <div className="rounded-[22px] bg-white p-6 text-[#001233] shadow-[0_32px_64px_-24px_rgba(0,0,0,.55)] sm:p-7">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#0047ab]">Best-price billing, explained</p>
                            <p className="mt-2.5 text-lg font-black leading-snug">Renting for 25 hours?</p>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                                We don&apos;t bill 25 × the hourly rate. We bill <b className="text-[#001233]">1 day + 1 hour</b> —
                                whichever mix of weeks, days and hours is cheapest for your exact window.
                            </p>
                            <div className="mt-5 space-y-2.5 text-sm">
                                <p className="flex justify-between rounded-xl bg-slate-50 px-4 py-3 font-semibold text-slate-500"><span>25 hours × hourly</span><span className="line-through">{inr(Number(categories[0]?.hourly_price ?? 99) * 25)}</span></p>
                                <p className="flex justify-between rounded-xl bg-blue-50 px-4 py-3 font-bold text-[#00285e] ring-1 ring-blue-100"><span>1 day + 1 hour (RideFlow)</span><span className="font-black text-[#0047ab]">{inr(Number(categories[0]?.daily_price ?? 799) + Number(categories[0]?.hourly_price ?? 99))}</span></p>
                            </div>
                            <p className="mt-3 text-xs font-semibold text-slate-400">Example uses {categories[0]?.name ?? 'Scooter'} pricing. Deposit extra, fully refundable.</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ---------- Testimonials (sample) ---------- */}
            <section className="rfx-wrap pt-20">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">Rider stories</p>
                        <h2 className="rfx-h2 mt-3">Loved on city runs & highway weekends</h2>
                    </div>
                    <p className="rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">Sample reviews · demo content</p>
                </div>
                <div className="mt-7 grid gap-4 md:grid-cols-3">
                    {[
                        ['Priya N.', 'Bengaluru', 'Booked an Access for a week of office runs. Price breakup was exactly what I paid, deposit came back the same evening I returned it.'],
                        ['Rahul V.', 'Pune', 'Classic 350 for a Lonavala weekend. Documents verified in an hour, bike was clean, helmet included. The 4-photo trip start is a smart touch.'],
                        ['Sneha K.', 'Hyderabad', 'Needed a scooter for two hours only — hourly pricing saved me from paying a full day. Delivery to my doorstep was on time.'],
                    ].map(([name, cityName, text]) => (
                        <figure key={name} className="rfx-card rfx-card-hover p-6">
                            <Quote className="h-6 w-6 text-blue-200" />
                            <span className="mt-3 flex gap-0.5 text-amber-400">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</span>
                            <blockquote className="mt-3 text-[15px] leading-relaxed text-slate-600">“{text}”</blockquote>
                            <figcaption className="mt-4 flex items-center gap-3">
                                <span className="grid h-10 w-10 place-items-center rounded-full rf-han-gradient-soft text-sm font-black text-white">{name.charAt(0)}</span>
                                <span><b className="block text-sm">{name}</b><span className="text-xs font-bold text-slate-400">{cityName} · sample review</span></span>
                            </figcaption>
                        </figure>
                    ))}
                </div>
            </section>

            {/* ---------- FAQ ---------- */}
            <section id="faq" className="rfx-wrap scroll-mt-28 pt-20">
                <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
                    <div>
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">FAQs</p>
                        <h2 className="rfx-h2 mt-3">Questions, answered</h2>
                        <p className="rfx-sub mt-2">Still unsure? Call us at <a href={`tel:${settings.support_phone}`} className="font-extrabold text-[#0047ab]">{settings.support_phone}</a> — a human picks up.</p>
                    </div>
                    <div className="space-y-3">
                        {[
                            ['What documents do I need?', 'Aadhaar card and a valid driving licence. Upload once on the frontend; the store verifies them before confirming your first booking.'],
                            ['How does pricing work?', `Pick any window from 1 hour to ${settings.max_booking_days} days. We automatically bill the cheapest combination of weekly, daily and hourly rates, plus a refundable deposit shown upfront.`],
                            ['When do I get my deposit back?', 'After trip-end inspection. Extra hours or damage (if any) are deducted with a clear breakup; the balance is refunded to your payment method or at the store.'],
                            ['Can the bike be delivered to me?', 'Yes — choose delivery at checkout for the store’s delivery charge, or self-pickup free from the store.'],
                            ['What if I need more time?', 'Request an extension from your booking page during the trip. The store approves it and the extra rent uses the same best-price mix.'],
                        ].map(([qText, aText]) => (
                            <details key={qText} className="rfx-card group px-6 py-5">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-black tracking-tight [&::-webkit-details-marker]:hidden">
                                    {qText}
                                    <ChevronDown className="h-5 w-5 shrink-0 text-[#0047ab] transition group-open:rotate-180" />
                                </summary>
                                <p className="mt-2.5 text-sm leading-relaxed text-slate-500">{aText}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* ---------- CTA ---------- */}
            <section className="rfx-wrap pt-20">
                <div className="relative overflow-hidden rounded-[28px]">
                    <img src="/images/bikes/sports.jpg" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#001233]/94 via-[#00285e]/80 to-[#0047ab]/30" />
                    <div className="relative px-6 py-12 text-white sm:px-10 sm:py-16">
                        <h2 className="max-w-xl text-3xl font-black leading-tight tracking-tight sm:text-[40px]">Your next ride is already parked nearby.</h2>
                        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-blue-100">{stats.bikes} bikes available right now across {stats.cities} cities, from {inr(stats.from_hourly)}/hour. Browse free — login only at checkout.</p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <a href="#bikes" className="rfx-btn rfx-btn-white">Browse bikes <ArrowRight className="h-4 w-4" /></a>
                            <Link href="/register" className="rfx-btn bg-white/12 text-white ring-1 ring-white/40 backdrop-blur hover:bg-white/20">Create free account</Link>
                        </div>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
