import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, Bike, CalendarDays, Car, Eye, Flag, Fuel, Gauge, HandCoins, MapPin, MessageCircle, Phone, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useState } from 'react';
import { FavouriteButton, ListingCard, OfferTimeline, fmtDate, km, ownersLabel, type Listing, type ListingSeller, type Offer } from '@/components/marketplace-ui';
import { Badge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { SharedProps } from '@/types';

interface Props {
    listing: Listing & { seller: ListingSeller; is_favourite?: boolean; offers_count?: number };
    similar: Listing[]; myOffer: Offer | null; canOffer: boolean; isOwner: boolean;
}

export default function ListingPage({ listing, similar, myOffer, canOffer, isOwner }: Props) {
    const { auth } = usePage<SharedProps>().props;
    const photos = listing.photos?.length ? listing.photos : listing.photo_url ? [{ id: 0, url: listing.photo_url }] : [];
    const [active, setActive] = useState(0);
    const [showReport, setShowReport] = useState(false);
    const offerForm = useForm({ amount: '', message: '' });
    const reportForm = useForm({ reason: 'spam', details: '' });
    const closed = listing.status === 'sold' || listing.status === 'expired';
    const seller = listing.seller;

    const specs: [string, string][] = [
        ['Brand', listing.brand], ['Model', listing.model], ['Variant', listing.variant || '—'],
        ['Year', String(listing.year)], ['Km driven', km(listing.km_driven)],
        ['Fuel', listing.fuel === 'cng' ? 'CNG' : titleCase(listing.fuel)],
        ['Transmission', listing.transmission && listing.transmission !== 'na' ? titleCase(listing.transmission) : '—'],
        ['Ownership', ownersLabel(listing.owners_count)],
        ['Registered in', [listing.registration_city, listing.registration_state].filter(Boolean).join(', ') || '—'],
        ['Insurance valid till', fmtDate(listing.insurance_valid_until)],
        ['Location', [listing.area, listing.city].filter(Boolean).join(', ')],
        ['Contact preference', titleCase(listing.contact_preference)],
    ];

    return (
        <PublicLayout>
            <Head title={listing.title} />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-8">
                <p className="mb-4 flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-500">
                    <Link href="/buy" className="hover:text-[#0047ab]">Buy / Sell</Link> <span>/</span>
                    <Link href={`/buy?vehicle=${listing.vehicle_type}`} className="hover:text-[#0047ab]">{listing.vehicle_type === 'car' ? 'Cars' : 'Bikes'}</Link> <span>/</span>
                    <span className="min-w-0 truncate text-[#001233]">{listing.title}</span>
                </p>

                {closed && (
                    <div className={`mb-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-bold ${listing.status === 'sold' ? 'border-violet-200 bg-violet-50 text-violet-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        {listing.status === 'sold' ? 'This vehicle has been sold. Browse similar listings below — fresh ones go live every day.' : 'This listing has expired and is no longer accepting offers.'}
                    </div>
                )}

                <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_.75fr]">
                    <div className="min-w-0">
                        <div className="rfx-card relative overflow-hidden">
                            {photos.length ? (
                                <img src={photos[Math.min(active, photos.length - 1)].url} alt={listing.title} className="aspect-[16/10] w-full object-cover" />
                            ) : (
                                <span className="grid aspect-[16/10] w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40">
                                    {listing.vehicle_type === 'car' ? <Car className="h-24 w-24" /> : <Bike className="h-24 w-24" />}
                                </span>
                            )}
                            {listing.featured && (
                                <span className="absolute left-0 top-4 inline-flex items-center gap-1 rounded-r-full bg-amber-400 py-1.5 pl-4 pr-4 text-xs font-black uppercase tracking-wide text-amber-950 shadow-lg"><Sparkles className="h-4 w-4" /> Featured</span>
                            )}
                            <FavouriteButton listingId={listing.id} active={listing.is_favourite} className="absolute right-4 top-4" />
                        </div>
                        {photos.length > 1 && (
                            <div className="no-scrollbar -mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pb-1">
                                {photos.map((p, i) => (
                                    <button key={p.id} onClick={() => setActive(i)} className={`shrink-0 overflow-hidden rounded-2xl ring-2 transition ${i === active ? 'ring-[#0047ab]' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                                        <img src={p.url} alt="" className="h-16 w-24 object-cover sm:h-20 sm:w-32" />
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="rfx-card mt-5 p-5 sm:p-7">
                            <h2 className="text-xl font-black text-[#001233]">Specifications</h2>
                            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
                                {specs.map(([k, v]) => (
                                    <div key={k} className="min-w-0">
                                        <dt className="text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">{k}</dt>
                                        <dd className="mt-0.5 truncate font-extrabold text-slate-800" title={v}>{v}</dd>
                                    </div>
                                ))}
                            </dl>
                            {listing.description && (
                                <>
                                    <h2 className="mt-7 text-xl font-black text-[#001233]">Seller&apos;s description</h2>
                                    <p className="mt-2 whitespace-pre-line text-[15px] font-medium leading-relaxed text-slate-600">{listing.description}</p>
                                </>
                            )}
                        </div>

                        <div className="mt-5 rounded-[20px] border border-amber-200 bg-amber-50 p-5">
                            <h3 className="flex items-center gap-2 font-black text-amber-900"><ShieldCheck className="h-5 w-5" /> Stay safe while buying</h3>
                            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm font-semibold leading-relaxed text-amber-900/80">
                                <li>Meet in a public place and inspect the vehicle in daylight before paying anything.</li>
                                <li>Check the RC, insurance and PUC papers, and match the chassis / engine numbers.</li>
                                <li>Never pay an advance to someone you have not met — token only after you see the vehicle.</li>
                                <li>Complete the RC transfer at the RTO promptly after purchase.</li>
                            </ul>
                        </div>
                    </div>

                    <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
                        <div className="rfx-card p-5 sm:p-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge value={listing.status} />
                                {listing.negotiable && <Badge value="negotiable" />}
                                <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-slate-400"><Eye className="h-4 w-4" /> {listing.views_count ?? 0} views</span>
                            </div>
                            <h1 className="mt-3 text-2xl font-black leading-tight tracking-tight text-[#001233]">{listing.title}</h1>
                            <p className="mt-2 text-[34px] font-black leading-none tracking-tight text-[#0047ab]">{inr(listing.expected_price)}</p>
                            <p className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] font-bold text-slate-600">
                                <span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4 text-blue-600" />{listing.year}</span>
                                <span className="inline-flex items-center gap-1"><Gauge className="h-4 w-4 text-blue-600" />{km(listing.km_driven)}</span>
                                <span className="inline-flex items-center gap-1"><Fuel className="h-4 w-4 text-blue-600" />{listing.fuel === 'cng' ? 'CNG' : titleCase(listing.fuel)}</span>
                                <span className="inline-flex items-center gap-1"><Users className="h-4 w-4 text-blue-600" />{ownersLabel(listing.owners_count)}</span>
                                <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4 text-blue-600" />{listing.area ? `${listing.area}, ` : ''}{listing.city}</span>
                            </p>
                            <p className="mt-2 text-xs font-semibold text-slate-400">Listed {fmtDate(listing.created_at)} · {listing.offers_count ?? 0} offer{(listing.offers_count ?? 0) === 1 ? '' : 's'} so far</p>

                            {isOwner ? (
                                <div className="mt-5 space-y-2">
                                    <p className="rounded-2xl bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-900">This is your listing.</p>
                                    <Link href={`/my/listings/${listing.id}/edit`} className="rfx-btn rfx-btn-primary w-full">Edit listing</Link>
                                    <Link href="/my/offers?tab=received" className="rfx-btn rfx-btn-outline w-full">View offers received</Link>
                                </div>
                            ) : closed ? (
                                <Link href={`/buy?vehicle=${listing.vehicle_type}`} className="rfx-btn rfx-btn-primary mt-5 w-full">Browse similar {listing.vehicle_type}s</Link>
                            ) : (
                                <>
                                    <button onClick={() => auth.user ? router.post(`/buy/${listing.id}/chat`) : router.get('/login')}
                                        className="rfx-btn rfx-btn-primary mt-5 w-full !py-3.5">
                                        <MessageCircle className="h-4 w-4" /> Chat with seller
                                    </button>
                                    {canOffer && !myOffer && (
                                        <form onSubmit={(e) => { e.preventDefault(); offerForm.post(`/buy/${listing.id}/offers`, { preserveScroll: true }); }} className="mt-4 border-t border-slate-100 pt-4">
                                            <h3 className="flex items-center gap-2 font-black text-[#001233]"><HandCoins className="h-5 w-5 text-[#0047ab]" /> Make an offer</h3>
                                            <label className="mt-3 block"><span className="rfx-label">Your price (₹)</span>
                                                <input type="number" min="1" className="rfx-input" placeholder={String(Math.round(Number(listing.expected_price) * 0.92))} value={offerForm.data.amount}
                                                    onChange={(e) => offerForm.setData('amount', e.target.value)} required />
                                                {offerForm.errors.amount && <span className="rf-error">{offerForm.errors.amount}</span>}</label>
                                            <label className="mt-3 block"><span className="rfx-label">Message (optional)</span>
                                                <textarea rows={2} className="rfx-input" placeholder="Serious buyer, can meet this weekend…" value={offerForm.data.message}
                                                    onChange={(e) => offerForm.setData('message', e.target.value)} />
                                                {offerForm.errors.message && <span className="rf-error">{offerForm.errors.message}</span>}</label>
                                            <button disabled={offerForm.processing} className="rfx-btn mt-3 w-full bg-amber-400 font-extrabold text-amber-950 shadow-lg transition hover:bg-amber-300 disabled:opacity-50">Send offer</button>
                                        </form>
                                    )}
                                    {!auth.user && (
                                        <p className="mt-4 rounded-2xl bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-900">
                                            <Link href="/login" className="underline">Login</Link> to make an offer or chat with the seller.
                                        </p>
                                    )}
                                </>
                            )}

                            {myOffer && (
                                <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="font-black text-[#001233]">Your offer · {inr(myOffer.amount)}</h3>
                                        <Badge value={myOffer.status} />
                                    </div>
                                    {myOffer.counter_amount && <p className="mt-1.5 text-sm font-bold text-violet-800">Seller countered at {inr(myOffer.counter_amount)}{myOffer.counter_message ? ` — “${myOffer.counter_message}”` : ''}</p>}
                                    <OfferTimeline events={myOffer.events} />
                                    <Link href="/my/offers?tab=sent" className="mt-3 inline-block text-sm font-extrabold text-[#0047ab] hover:underline">Manage in My offers →</Link>
                                </div>
                            )}
                        </div>

                        <div className="rfx-card p-5 sm:p-6">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-slate-400">Seller</p>
                            <div className="mt-3 flex items-center gap-3">
                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full rf-han-gradient-soft text-lg font-black text-white">{seller.name.charAt(0)}</span>
                                <div className="min-w-0">
                                    <p className="truncate font-black text-[#001233]">{seller.name}</p>
                                    <p className="text-[13px] font-semibold text-slate-500">{seller.city ?? listing.city}{seller.joined ? ` · member since ${fmtDate(seller.joined)}` : ''}</p>
                                </div>
                            </div>
                            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-extrabold text-slate-700">
                                <Phone className="h-4 w-4 shrink-0 text-[#0047ab]" />
                                {seller.phone ? <a href={`tel:${seller.phone}`} className="text-[#0047ab]">{seller.phone}</a> : <>{seller.phone_masked ?? '•• ••••• •••••'} <span className="font-semibold text-slate-400">· chat to reveal</span></>}
                            </p>
                            {!isOwner && (
                                <div className="mt-4">
                                    <button onClick={() => setShowReport(!showReport)} className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-slate-400 transition hover:text-red-600">
                                        <Flag className="h-3.5 w-3.5" /> Report this listing
                                    </button>
                                    {showReport && (
                                        <form onSubmit={(e) => { e.preventDefault(); reportForm.post(`/buy/${listing.id}/report`, { preserveScroll: true, onSuccess: () => setShowReport(false) }); }} className="mt-3 space-y-3">
                                            <label className="block"><span className="rfx-label">Reason</span>
                                                <select className="rfx-input" value={reportForm.data.reason} onChange={(e) => reportForm.setData('reason', e.target.value)}>
                                                    <option value="spam">Spam / fake listing</option>
                                                    <option value="misleading">Misleading details or photos</option>
                                                    <option value="already_sold">Already sold</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                {reportForm.errors.reason && <span className="rf-error">{reportForm.errors.reason}</span>}</label>
                                            <label className="block"><span className="rfx-label">Details</span>
                                                <textarea rows={2} className="rfx-input" value={reportForm.data.details} onChange={(e) => reportForm.setData('details', e.target.value)} placeholder="What looks wrong?" />
                                                {reportForm.errors.details && <span className="rf-error">{reportForm.errors.details}</span>}</label>
                                            <button disabled={reportForm.processing} className="rfx-btn w-full border border-red-200 bg-red-50 font-extrabold text-red-700 transition hover:bg-red-100 disabled:opacity-50">Submit report</button>
                                        </form>
                                    )}
                                </div>
                            )}
                        </div>
                    </aside>
                </div>

                {similar.length > 0 && (
                    <section className="mt-12">
                        <h2 className="rfx-h2">Similar {listing.vehicle_type}s</h2>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {similar.map((l) => <ListingCard key={l.id} listing={l} />)}
                        </div>
                    </section>
                )}
            </div>
        </PublicLayout>
    );
}
