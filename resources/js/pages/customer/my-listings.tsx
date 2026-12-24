import { Head, Link, router } from '@inertiajs/react';
import { Bike, Car, Eye, HandCoins, Heart, MapPin, Pencil, Plus, RefreshCw, SendHorizonal, Tag, Trash2 } from 'lucide-react';
import { fmtDate, km, type Listing } from '@/components/marketplace-ui';
import { Badge, Empty, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import type { Paginator } from '@/types';
import { CustomerHead, CustomerTabs } from './shared';

interface Props { listings: Paginator<Listing>; stats: { live: number; pending: number; sold: number; total_offers: number } }

export default function MyListings({ listings, stats }: Props) {
    const act = (url: string, confirmMsg?: string) => {
        if (confirmMsg && !window.confirm(confirmMsg)) return;
        router.post(url, {}, { preserveScroll: true });
    };
    return (
        <PublicLayout>
            <Head title="My listings" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My listings" subtitle="Your bikes and cars for sale — newest first. Track offers, renew before expiry and mark sold when the deal closes." />
                <CustomerTabs active="/my/listings" />

                <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {([['Live listings', stats.live], ['Pending approval', stats.pending], ['Sold', stats.sold], ['Total offers', stats.total_offers]] as const).map(([label, value], i) => (
                        <div key={label} className={`rounded-[20px] p-4 sm:p-5 ${i === 0 ? 'rf-han-gradient text-white' : 'rfx-card'}`}>
                            <p className={`text-[11px] font-extrabold uppercase tracking-[.12em] ${i === 0 ? 'text-blue-200' : 'text-slate-500'}`}>{label}</p>
                            <p className="mt-1.5 text-3xl font-black tracking-tight">{value}</p>
                        </div>
                    ))}
                </div>

                <div className="mb-5 flex flex-wrap gap-2.5">
                    <Link href="/sell" className="rfx-btn rfx-btn-primary"><Plus className="h-4 w-4" /> Sell another vehicle</Link>
                    <Link href="/my/offers?tab=received" className="rfx-btn rfx-btn-outline"><HandCoins className="h-4 w-4" /> Offers received</Link>
                    <Link href="/buy" className="rfx-btn rfx-btn-outline"><Tag className="h-4 w-4" /> Browse marketplace</Link>
                </div>

                {listings.data.length === 0 ? (
                    <div className="rfx-card">
                        <Empty title="Nothing listed yet" text="Sell your bike or car directly to a buyer — list it in minutes, receive offers and negotiate in chat." />
                        <p className="flex justify-center pb-8"><Link href="/sell" className="rfx-btn rfx-btn-primary"><Plus className="h-4 w-4" /> Sell your vehicle</Link></p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {listings.data.map((l) => (
                            <article key={l.id} className="rfx-card rfx-card-hover overflow-hidden sm:flex">
                                <Link href={`/buy/${l.id}`} className="relative block shrink-0 sm:w-60">
                                    {l.photo_url
                                        ? <img src={l.photo_url} alt={l.title} className="aspect-[16/9] h-full w-full object-cover sm:aspect-auto sm:min-h-44" />
                                        : <span className="grid aspect-[16/9] h-full w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40 sm:aspect-auto sm:min-h-44">{l.vehicle_type === 'car' ? <Car className="h-14 w-14" /> : <Bike className="h-14 w-14" />}</span>}
                                    {l.featured && <span className="absolute left-0 top-3 rounded-r-full bg-amber-400 py-1 pl-3 pr-3 text-[11px] font-black uppercase tracking-wide text-amber-950">Featured</span>}
                                </Link>
                                <div className="min-w-0 flex-1 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <Link href={`/buy/${l.id}`} className="font-black text-[#001233] hover:text-[#0047ab]">{l.title}</Link>
                                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] font-semibold text-slate-500">
                                                <span>{l.year} · {km(l.km_driven)}</span>
                                                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{l.area ? `${l.area}, ` : ''}{l.city}</span>
                                                <span>Listed {fmtDate(l.created_at)}</span>
                                            </p>
                                        </div>
                                        <span className="flex shrink-0 flex-wrap gap-1.5"><Badge value={l.status} />{l.negotiable && <Badge value="negotiable" />}</span>
                                    </div>
                                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                        <span className="text-xl font-black text-[#0047ab]">{inr(l.expected_price)}</span>
                                        <span className="inline-flex items-center gap-1 font-bold text-slate-500"><HandCoins className="h-4 w-4" /> {l.offers_count ?? 0} offers</span>
                                        <span className="inline-flex items-center gap-1 font-bold text-slate-500"><Heart className="h-4 w-4" /> {l.favourites_count ?? 0}</span>
                                        <span className="inline-flex items-center gap-1 font-bold text-slate-500"><Eye className="h-4 w-4" /> {l.views_count ?? 0} views</span>
                                        {l.status === 'live' && l.expires_at && <span className="font-bold text-slate-500">Expires {fmtDate(l.expires_at)}</span>}
                                        {l.status === 'sold' && l.sold_at && <span className="font-bold text-violet-700">Sold {fmtDate(l.sold_at)}</span>}
                                    </div>
                                    {l.status === 'rejected' && l.rejection_reason && (
                                        <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[13px] font-bold text-red-700">Rejected: {l.rejection_reason} — fix it and submit again.</p>
                                    )}
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        <Link href={`/buy/${l.id}`} className="rfx-btn rfx-btn-outline !px-4 !py-2"><Eye className="h-4 w-4" /> View</Link>
                                        <Link href={`/my/listings/${l.id}/edit`} className="rfx-btn rfx-btn-outline !px-4 !py-2"><Pencil className="h-4 w-4" /> Edit</Link>
                                        {['draft', 'rejected', 'expired'].includes(l.status) && (
                                            <button onClick={() => act(`/my/listings/${l.id}/submit`)} className="rfx-btn rfx-btn-primary !px-4 !py-2"><SendHorizonal className="h-4 w-4" /> Submit for approval</button>
                                        )}
                                        {['live', 'expired'].includes(l.status) && (
                                            <button onClick={() => act(`/my/listings/${l.id}/renew`)} className="rfx-btn rfx-btn-outline !px-4 !py-2"><RefreshCw className="h-4 w-4" /> Renew</button>
                                        )}
                                        {l.status === 'live' && (
                                            <button onClick={() => act(`/my/listings/${l.id}/mark-sold`, 'Mark this listing as sold? It will stop accepting offers.')} className="rfx-btn bg-violet-600 !px-4 !py-2 font-extrabold text-white transition hover:bg-violet-500">Mark sold</button>
                                        )}
                                        {l.status === 'draft' && (
                                            <button onClick={() => { if (window.confirm('Delete this draft listing?')) router.delete(`/my/listings/${l.id}`, { preserveScroll: true }); }}
                                                className="rfx-btn border border-red-200 bg-red-50 !px-4 !py-2 font-extrabold text-red-700 transition hover:bg-red-100"><Trash2 className="h-4 w-4" /> Delete</button>
                                        )}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={listings} label="listings" /></div>
            </div>
        </PublicLayout>
    );
}
