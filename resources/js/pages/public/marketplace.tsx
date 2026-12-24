import { Head, Link, router } from '@inertiajs/react';
import { Bike, Car, HandCoins, Search, ShieldCheck, SlidersHorizontal, Tag } from 'lucide-react';
import { useState } from 'react';
import { ListingCard, type Listing } from '@/components/marketplace-ui';
import { Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import type { Paginator } from '@/types';

interface Filters { vehicle?: string; q?: string; city?: string; brand?: string; min_price?: string; max_price?: string; year_min?: string; km_max?: string; fuel?: string; owners?: string; sort?: string }
interface Props { listings: Paginator<Listing>; filters: Filters; cities: string[]; brands: string[]; stats: { live_bikes: number; live_cars: number; sold: number } }

export default function Marketplace({ listings, filters, cities, brands, stats }: Props) {
    const [f, setF] = useState<Filters>({ vehicle: 'bike', sort: 'newest', ...filters });
    const [showFilters, setShowFilters] = useState(false);
    const apply = (next: Filters) => {
        setF(next);
        const params = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined && v !== ''));
        router.get('/buy', params, { preserveScroll: true, preserveState: true });
    };
    const set = (k: keyof Filters, v: string) => apply({ ...f, [k]: v });
    const vehicle = f.vehicle === 'car' ? 'car' : 'bike';

    return (
        <PublicLayout>
            <Head title="Buy & sell bikes and cars" />
            <section className="rf-han-gradient relative overflow-hidden text-white">
                <div className="rfx-dots absolute inset-0 opacity-40" />
                <div className="rfx-wrap relative py-12 sm:py-16">
                    <p className="rfx-eyebrow bg-white/10 text-blue-200 ring-1 ring-white/20"><HandCoins className="h-3.5 w-3.5" /> RideFlow Marketplace</p>
                    <h1 className="mt-4 max-w-2xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">Buy &amp; sell bikes and cars</h1>
                    <p className="mt-3 max-w-xl text-[15px] font-medium leading-relaxed text-blue-100">
                        Genuine owners, honest prices, no middlemen. Make an offer, chat with the seller and close the deal in person.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-2.5 text-sm font-bold">
                        <span className="rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20">{stats.live_bikes} bikes live</span>
                        <span className="rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20">{stats.live_cars} cars live</span>
                        <span className="rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20">{stats.sold} sold through RideFlow</span>
                        <Link href="/sell" className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 font-extrabold text-amber-950 transition hover:bg-amber-300"><Tag className="h-4 w-4" /> Sell your vehicle</Link>
                    </div>
                    <div className="mt-8 inline-flex rounded-full bg-white/10 p-1.5 ring-1 ring-white/25">
                        {([['bike', Bike, 'Bikes'], ['car', Car, 'Cars']] as const).map(([value, Icon, label]) => (
                            <button key={value} onClick={() => set('vehicle', value)}
                                className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-extrabold transition sm:px-9 ${vehicle === value ? 'bg-white text-[#0047ab] shadow-lg' : 'text-blue-100 hover:text-white'}`}>
                                <Icon className="h-5 w-5" /> {label}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            <div className="rfx-wrap pb-4 pt-6 sm:pt-8">
                <form onSubmit={(e) => { e.preventDefault(); apply(f); }} className="rfx-card p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <label className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                            <input className="rfx-input !pl-11" placeholder={`Search ${vehicle}s — brand, model, area…`} value={f.q ?? ''}
                                onChange={(e) => setF({ ...f, q: e.target.value })} />
                        </label>
                        <select className="rfx-input sm:w-48" value={f.city ?? ''} onChange={(e) => set('city', e.target.value)} aria-label="City">
                            <option value="">All cities</option>
                            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select className="rfx-input sm:w-44" value={f.sort ?? 'newest'} onChange={(e) => set('sort', e.target.value)} aria-label="Sort">
                            <option value="newest">Newest first</option>
                            <option value="price_low">Price: low to high</option>
                            <option value="price_high">Price: high to low</option>
                        </select>
                        <button type="button" onClick={() => setShowFilters(!showFilters)}
                            className={`rfx-btn ${showFilters ? 'rfx-btn-primary' : 'rfx-btn-outline'} shrink-0`}>
                            <SlidersHorizontal className="h-4 w-4" /> Filters
                        </button>
                        <button className="rfx-btn rfx-btn-primary shrink-0">Search</button>
                    </div>
                    {showFilters && (
                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 md:grid-cols-4 xl:grid-cols-7">
                            <label className="block"><span className="rfx-label">Brand</span>
                                <select className="rfx-input" value={f.brand ?? ''} onChange={(e) => set('brand', e.target.value)}>
                                    <option value="">All brands</option>{brands.map((b) => <option key={b} value={b}>{b}</option>)}
                                </select></label>
                            <label className="block"><span className="rfx-label">Min price (₹)</span>
                                <input type="number" min="0" className="rfx-input" placeholder="0" value={f.min_price ?? ''} onChange={(e) => setF({ ...f, min_price: e.target.value })} onBlur={() => apply(f)} /></label>
                            <label className="block"><span className="rfx-label">Max price (₹)</span>
                                <input type="number" min="0" className="rfx-input" placeholder="Any" value={f.max_price ?? ''} onChange={(e) => setF({ ...f, max_price: e.target.value })} onBlur={() => apply(f)} /></label>
                            <label className="block"><span className="rfx-label">Year from</span>
                                <input type="number" className="rfx-input" placeholder="2018" value={f.year_min ?? ''} onChange={(e) => setF({ ...f, year_min: e.target.value })} onBlur={() => apply(f)} /></label>
                            <label className="block"><span className="rfx-label">Max km driven</span>
                                <input type="number" min="0" className="rfx-input" placeholder="Any" value={f.km_max ?? ''} onChange={(e) => setF({ ...f, km_max: e.target.value })} onBlur={() => apply(f)} /></label>
                            <label className="block"><span className="rfx-label">Fuel</span>
                                <select className="rfx-input" value={f.fuel ?? ''} onChange={(e) => set('fuel', e.target.value)}>
                                    <option value="">Any fuel</option><option value="petrol">Petrol</option><option value="diesel">Diesel</option>
                                    <option value="cng">CNG</option><option value="electric">Electric</option>
                                </select></label>
                            <label className="block"><span className="rfx-label">Owners</span>
                                <select className="rfx-input" value={f.owners ?? ''} onChange={(e) => set('owners', e.target.value)}>
                                    <option value="">Any</option><option value="1">1st owner</option><option value="2">2nd owner</option><option value="3">3 or more</option>
                                </select></label>
                            <div className="col-span-2 flex items-end md:col-span-4 xl:col-span-7">
                                <button type="button" onClick={() => apply({ vehicle, sort: 'newest' })} className="text-sm font-extrabold text-[#0047ab] hover:underline">Clear all filters</button>
                            </div>
                        </div>
                    )}
                </form>

                <p className="mt-6 text-sm font-bold text-slate-500">
                    <span className="text-lg font-black text-[#001233]">{listings.total}</span> {vehicle}{listings.total === 1 ? '' : 's'} for sale{f.city ? ` in ${f.city}` : ''}
                </p>

                {listings.data.length === 0 ? (
                    <div className="rfx-card mt-4">
                        <Empty title={`No ${vehicle}s match your search`} text="Try widening the price or km range, or clear the filters — new listings go live every day." />
                        <p className="flex flex-wrap justify-center gap-2 pb-8">
                            <button onClick={() => apply({ vehicle, sort: 'newest' })} className="rfx-btn rfx-btn-primary">Clear filters</button>
                            <Link href="/sell" className="rfx-btn rfx-btn-outline"><Tag className="h-4 w-4" /> Sell your {vehicle}</Link>
                        </p>
                    </div>
                ) : (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {listings.data.map((l) => <ListingCard key={l.id} listing={l} />)}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={listings} label={`${vehicle}s`} /></div>

                <section className="rf-han-gradient relative mt-10 overflow-hidden rounded-[24px] text-white">
                    <div className="rfx-dots absolute inset-0 opacity-40" />
                    <div className="relative flex flex-wrap items-center justify-between gap-5 p-6 sm:p-9">
                        <div className="min-w-0 max-w-xl">
                            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Selling your bike or car?</h2>
                            <p className="mt-2 flex items-start gap-2 text-sm font-medium leading-relaxed text-blue-100">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
                                List in minutes with photos, receive offers, negotiate in chat and meet the buyer — no commission agents in between.
                            </p>
                        </div>
                        <Link href="/sell" className="rfx-btn bg-amber-400 font-extrabold text-amber-950 shadow-lg transition hover:bg-amber-300"><Tag className="h-4 w-4" /> Sell your vehicle</Link>
                    </div>
                </section>
            </div>
        </PublicLayout>
    );
}
