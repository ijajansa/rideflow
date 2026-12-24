import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, BadgeCheck, ChevronDown, MapPin, ShieldCheck, Store as StoreIcon, Truck, Wallet } from 'lucide-react';
import { Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import type { Bike, Category, Paginator, SharedProps, Store } from '@/types';
import { BikeCard } from './home';

const cityImages: Record<string, string> = {
    Pune: '/images/bikes/cruiser.jpg', Bengaluru: '/images/bikes/sports.jpg', Hyderabad: '/images/bikes/scooter.jpg',
};

interface CityProps {
    city: string; slug: string; vehicle?: 'bike'|'car'; bikes: Paginator<Bike>; stores: Store[];
    categories: Category[]; faqs: [string, string][];
    otherCities: { city: string; slug: string }[];
    stats: { bikes: number; available: number; stores: number; from_hourly: number; from_daily: number };
}

export default function CityPage({ city, slug, vehicle = 'bike', bikes, stores, categories, faqs, otherCities, stats }: CityProps) {
    const isCar = vehicle === 'car'; const noun = isCar ? 'car' : 'bike'; const nouns = isCar ? 'cars' : 'bikes';
    const prefix = isCar ? 'car-rental' : 'bike-rental';
    const { settings } = usePage<SharedProps>().props;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
                    { '@type': 'ListItem', position: 2, name: `${isCar ? 'Car' : 'Bike'} rental in ${city}`, item: `${origin}/${prefix}/${slug}` },
                ],
            },
            {
                '@type': 'FAQPage',
                mainEntity: faqs.map(([q, a]) => ({
                    '@type': 'Question', name: q,
                    acceptedAnswer: { '@type': 'Answer', text: a },
                })),
            },
            {
                '@type': 'ItemList',
                name: `${isCar ? 'Cars' : 'Bikes'} for rent in ${city}`,
                itemListElement: bikes.data.slice(0, 10).map((b, i) => ({
                    '@type': 'ListItem', position: i + 1, name: b.name, url: `${origin}/${b.vehicle_type === 'car' ? 'cars' : 'bikes'}/${b.id}`,
                })),
            },
        ],
    };
    const description = `Rent a ${noun} in ${city} from ${inr(stats.from_hourly)}/hour or ${inr(stats.from_daily)}/day. ${stats.bikes} ${nouns} from ${stats.stores} verified local store${stats.stores === 1 ? '' : 's'} with refundable deposit and doorstep delivery.`;

    return (
        <PublicLayout>
            <Head title={`${isCar ? 'Car' : 'Bike'} rental in ${city} — from ${inr(stats.from_hourly)}/hour`}>
                <meta name="description" content={description} />
                <meta property="og:type" content="website" />
                <meta property="og:title" content={`${isCar ? 'Car' : 'Bike'} rental in ${city} · RideFlow Rentals`} />
                <meta property="og:description" content={description} />
                <meta property="og:url" content={`${origin}/${prefix}/${slug}`} />
                <meta property="og:image" content={`${origin}${cityImages[city] ?? '/images/bikes/default.jpg'}`} />
                <meta name="twitter:card" content="summary_large_image" />
                <link rel="canonical" href={`${origin}/${prefix}/${slug}`} />
                <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
            </Head>

            <section className="relative overflow-hidden bg-[#001233] text-white">
                <img src={isCar ? '/images/cars/innova.jpg' : (cityImages[city] ?? '/images/bikes/default.jpg')} alt={`${isCar ? 'Car' : 'Bike'} rental in ${city}`}
                    fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[72%_center] opacity-90" />
                <div className="rfx-hero-overlay absolute inset-0" />
                <div className="rfx-hero-fade absolute inset-0" />
                <div className="rfx-wrap relative pb-16 pt-14 sm:pt-20 lg:pb-20">
                    <p className="text-sm font-bold text-blue-200">
                        <Link href="/" className="hover:text-white">Home</Link> <span className="mx-1 text-blue-400">/</span> {isCar ? 'Car' : 'Bike'} rental in {city}
                    </p>
                    <h1 className="rfx-h1 mt-4 max-w-3xl">{isCar ? 'Car' : 'Bike'} rental in {city}.<br /><span className="rf-han-text-gradient">From {inr(stats.from_hourly)}/hour.</span></h1>
                    <p className="mt-5 max-w-xl text-base leading-relaxed text-blue-100/90 sm:text-lg">
                        {stats.available} of {stats.bikes} {nouns} available now from {stats.stores} verified local
                        store{stats.stores === 1 ? '' : 's'} in {city}. Rent by the hour, day or week — best-price
                        billing, refundable deposit, helmet included.
                    </p>
                    <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-bold">
                        {['No login to browse', 'Aadhaar + licence only', 'Doorstep delivery', `Free cancellation ${settings.cancel_free_hours}h before`].map((t) => (
                            <li key={t} className="flex items-center gap-2"><BadgeCheck className="h-[18px] w-[18px] text-emerald-400" /> {t}</li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="rfx-wrap pt-12">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">{city} fleet</p>
                        <h2 className="rfx-h2 mt-3">{isCar ? 'Cars' : 'Bikes'} available in {city}</h2>
                    </div>
                    <Link href={`/?vehicle=${vehicle}&city=${encodeURIComponent(city)}#bikes`} className="rfx-btn rfx-btn-outline !py-2.5">
                        Search with dates <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
                {bikes.data.length === 0 ? (
                    <div className="rfx-card mt-6"><Empty text={`No ${nouns} listed in ${city} yet — check another city.`} /></div>
                ) : (
                    <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                        {bikes.data.map((b) => <BikeCard key={b.id} bike={b} />)}
                    </div>
                )}
                <div className="rfx-card mt-6"><Pagination paginator={bikes} label={nouns} /></div>
            </section>

            <section className="rfx-wrap grid gap-5 pt-16 lg:grid-cols-2">
                <div className="rfx-card p-6 sm:p-7">
                    <h2 className="flex items-center gap-2 text-xl font-black tracking-tight">
                        <StoreIcon className="h-5 w-5 text-[#0047ab]" /> Stores in {city}
                    </h2>
                    <ul className="mt-4 space-y-3">
                        {stores.map((s) => (
                            <li key={s.id} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
                                <b className="text-slate-900">{s.name}</b>
                                <p className="mt-0.5 flex items-start gap-1.5 text-sm font-semibold text-slate-500">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /> {s.address ?? city}
                                </p>
                                <p className="mt-1 text-sm font-semibold text-slate-500">
                                    {s.phone} · doorstep delivery {inr(s.delivery_charge)}
                                </p>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                        {[[ShieldCheck, 'PUC · Insurance · RC checked'], [Wallet, 'Refundable deposit'], [Truck, 'Doorstep delivery']].map(([Icon, text]: any) => (
                            <p key={text} className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-[13px] font-extrabold text-[#00285e]">
                                <Icon className="h-4 w-4 shrink-0 text-[#0047ab]" /> {text}
                            </p>
                        ))}
                    </div>
                </div>
                <div className="rfx-card overflow-hidden">
                    <h2 className="px-6 pt-6 text-xl font-black tracking-tight">Rental prices in {city}</h2>
                    <p className="px-6 pt-1 text-sm font-semibold text-slate-500">One platform price per category — the same at every store. We always bill the cheapest hour/day/week mix.</p>
                    <div className="rf-table-wrap mt-3"><table className="rf-table !min-w-0">
                        <thead><tr><th className="rf-th">Category</th><th className="rf-th">Hourly</th><th className="rf-th">Daily</th><th className="rf-th">Weekly</th><th className="rf-th">Deposit</th></tr></thead>
                        <tbody>{categories.map((c) => (
                            <tr key={c.id}>
                                <td className="rf-td font-black text-slate-800">{c.name}{c.km_per_day ? <span className="block text-xs font-bold text-[#0047ab]">{c.km_per_day} km/day included{c.driver_available ? ` · driver ${inr(c.driver_charge_per_day)}/day` : ''}</span> : null}</td>
                                <td className="rf-td">{inr(c.hourly_price)}</td>
                                <td className="rf-td font-bold">{inr(c.daily_price)}</td>
                                <td className="rf-td font-bold text-[#0047ab]">{inr(c.weekly_price)}</td>
                                <td className="rf-td">{inr(c.deposit_amount)}</td>
                            </tr>))}
                        </tbody>
                    </table></div>
                </div>
            </section>

            <section className="rfx-wrap pt-16">
                <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]">FAQs</p>
                <h2 className="rfx-h2 mt-3">Renting a {noun} in {city}, answered</h2>
                <div className="mt-6 grid gap-3 lg:grid-cols-2">
                    {faqs.map(([q, a]) => (
                        <details key={q} className="rfx-card group h-fit px-6 py-5">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-black tracking-tight [&::-webkit-details-marker]:hidden">
                                {q}
                                <ChevronDown className="h-5 w-5 shrink-0 text-[#0047ab] transition group-open:rotate-180" />
                            </summary>
                            <p className="mt-2.5 text-sm leading-relaxed text-slate-500">{a}</p>
                        </details>
                    ))}
                </div>
            </section>

            {otherCities.length > 0 && (
                <section className="rfx-wrap pt-16">
                    <h2 className="rfx-h2">Also riding in</h2>
                    <div className="mt-5 flex flex-wrap gap-3">
                        {otherCities.map((c) => (
                            <Link key={c.slug} href={`/${prefix}/${c.slug}`}
                                className="rfx-btn rfx-btn-outline !py-3">
                                <MapPin className="h-4 w-4 text-[#0047ab]" /> {isCar ? 'Car' : 'Bike'} rental in {c.city} <ArrowRight className="h-4 w-4" />
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </PublicLayout>
    );
}
