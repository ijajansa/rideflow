import { Head, Link, router } from '@inertiajs/react';
import { Package, Search, ShieldCheck, ShoppingCart, SlidersHorizontal, Store, Truck } from 'lucide-react';
import { useState } from 'react';
import { CartDrawer, PartCard, useCart } from '@/components/parts-shop-ui';
import { Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { cartCount } from '@/lib/parts-cart';
import { inr, titleCase } from '@/lib/format';
import type { DeliveryConfig, Paginator, ShopPart } from '@/types';

interface Filters { q?: string; category?: string; brand?: string; vehicle?: string; city?: string; store_id?: string; max_price?: string; sort?: string }
interface Props {
    parts: Paginator<ShopPart>; filters: Filters; categories: string[]; brands: string[];
    cities: string[]; stores: { id: number; name: string; city: string }[]; delivery: DeliveryConfig;
}

export default function PartsShop({ parts, filters, categories, brands, cities, stores, delivery }: Props) {
    const [f, setF] = useState<Filters>({ sort: 'newest', ...filters });
    const [showFilters, setShowFilters] = useState(false);
    const [drawer, setDrawer] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const cart = useCart();
    const apply = (next: Filters) => {
        setF(next);
        const params = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined && v !== ''));
        router.get('/parts', params, { preserveScroll: true, preserveState: true });
    };
    const set = (k: keyof Filters, v: string) => apply({ ...f, [k]: v });

    return (
        <PublicLayout>
            <Head title="Spare parts shop" />
            <section className="rf-han-gradient relative overflow-hidden text-white">
                <div className="rfx-dots absolute inset-0 opacity-40" />
                <div className="rfx-wrap relative py-12 sm:py-16">
                    <p className="rfx-eyebrow bg-white/10 text-blue-200 ring-1 ring-white/20"><Package className="h-3.5 w-3.5" /> RideFlow Parts Shop</p>
                    <h1 className="mt-4 max-w-2xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">Genuine spare parts, from your local store</h1>
                    <p className="mt-3 max-w-xl text-[15px] font-medium leading-relaxed text-blue-100">
                        Brake pads, oils, filters, batteries and more — live stock from RideFlow stores.
                        Order online, pick up free or get it delivered. GST invoice on every order.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-2.5 text-sm font-bold">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20"><Store className="h-4 w-4" /> {parts.total} parts in stock</span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20"><Truck className="h-4 w-4" /> Delivery {inr(delivery.charge)} · free above {inr(delivery.free_above)}</span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20"><ShieldCheck className="h-4 w-4" /> Cancel free until packed</span>
                        <Link href="/parts/cart" className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 font-extrabold text-amber-950 transition hover:bg-amber-300">
                            <ShoppingCart className="h-4 w-4" /> My cart{cartCount(cart) ? ` (${cartCount(cart)})` : ''}
                        </Link>
                    </div>
                </div>
            </section>

            <div className="rfx-wrap pb-4 pt-6 sm:pt-8">
                <form onSubmit={(e) => { e.preventDefault(); apply(f); }} className="rfx-card p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <label className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                            <input className="rfx-input !pl-11" placeholder="Search parts — brake pads, engine oil, Activa…" value={f.q ?? ''}
                                onChange={(e) => setF({ ...f, q: e.target.value })} />
                        </label>
                        <select className="rfx-input sm:w-44" value={f.city ?? ''} onChange={(e) => set('city', e.target.value)} aria-label="City">
                            <option value="">All cities</option>
                            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select className="rfx-input sm:w-48" value={f.sort ?? 'newest'} onChange={(e) => set('sort', e.target.value)} aria-label="Sort">
                            <option value="newest">Newest first</option>
                            <option value="price_low">Price: low to high</option>
                            <option value="price_high">Price: high to low</option>
                            <option value="name">Name A–Z</option>
                        </select>
                        <button type="button" onClick={() => setShowFilters(!showFilters)}
                            className={`rfx-btn ${showFilters ? 'rfx-btn-primary' : 'rfx-btn-outline'} shrink-0`}>
                            <SlidersHorizontal className="h-4 w-4" /> Filters
                        </button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => set('category', '')}
                            className={`rfx-chip ${!f.category ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>All parts</button>
                        {categories.map((c) => (
                            <button key={c} type="button" onClick={() => set('category', c)}
                                className={`rfx-chip ${f.category === c ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                                {titleCase(c)}
                            </button>
                        ))}
                    </div>
                    {showFilters && (
                        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                            <label><span className="rfx-label">Brand</span>
                                <select className="rfx-input" value={f.brand ?? ''} onChange={(e) => set('brand', e.target.value)}>
                                    <option value="">All brands</option>
                                    {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                                </select></label>
                            <label><span className="rfx-label">Compatible vehicle</span>
                                <input className="rfx-input" placeholder="e.g. Activa, Pulsar, Creta" value={f.vehicle ?? ''}
                                    onChange={(e) => setF({ ...f, vehicle: e.target.value })} /></label>
                            <label><span className="rfx-label">Store</span>
                                <select className="rfx-input" value={f.store_id ?? ''} onChange={(e) => set('store_id', e.target.value)}>
                                    <option value="">All stores</option>
                                    {stores.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
                                </select></label>
                            <label><span className="rfx-label">Max price (ex-GST ₹)</span>
                                <input type="number" min="0" className="rfx-input" placeholder="Any" value={f.max_price ?? ''}
                                    onChange={(e) => setF({ ...f, max_price: e.target.value })} /></label>
                            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
                                <button type="submit" className="rfx-btn rfx-btn-primary !py-2.5">Apply filters</button>
                                <button type="button" onClick={() => apply({ sort: 'newest' })} className="rfx-btn rfx-btn-outline !py-2.5">Clear all</button>
                            </div>
                        </div>
                    )}
                </form>

                <p className="mt-6 text-sm font-bold text-slate-500">
                    {parts.total} part{parts.total === 1 ? '' : 's'} in stock{f.city ? ` in ${f.city}` : ''}{f.category ? ` · ${titleCase(f.category)}` : ''}
                    <span className="font-semibold text-slate-400"> — prices include GST breakup on every card. One cart = one store.</span>
                </p>
                {parts.data.length === 0 ? (
                    <div className="rfx-card mt-4"><Empty title="No parts match" text="Try a different search, category or city — or clear the filters to see everything in stock." /></div>
                ) : (
                    <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {parts.data.map((part) => (
                            <PartCard key={part.id} part={part} onAdded={(replaced) => {
                                setNotice(replaced ? 'Your cart switched to this store — previous items were removed (one store per order).' : null);
                                setDrawer(true);
                            }} />
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-6"><Pagination paginator={parts} label="parts" /></div>
            </div>
            <CartDrawer open={drawer} onClose={() => setDrawer(false)} delivery={delivery} notice={notice} />
        </PublicLayout>
    );
}
