import { Link, router } from '@inertiajs/react';
import { Bike, Car, Fuel, Gauge, Heart, MapPin, Sparkles, UserRound, Users } from 'lucide-react';
import { Badge } from '@/components/rideflow-ui';
import { inr, titleCase } from '@/lib/format';

export interface ListingPhoto { id: number; url: string }
export interface ListingSeller { id: number; name: string; city?: string | null; phone_masked?: string | null; phone?: string | null; joined?: string | null }
export interface Listing {
    id: number; seller_id?: number; vehicle_type: 'bike' | 'car' | string;
    brand: string; model: string; variant?: string | null; year: number; km_driven: number;
    fuel: string; transmission?: string | null; owners_count: number;
    registration_city?: string | null; registration_state?: string | null;
    insurance_valid_until?: string | null; expected_price: number | string; negotiable?: boolean;
    description?: string | null; city: string; area?: string | null; contact_preference?: string;
    status: string; rejection_reason?: string | null; featured?: boolean;
    expires_at?: string | null; sold_at?: string | null; views_count?: number;
    photo_url?: string | null; photos?: ListingPhoto[]; title: string; created_at: string;
    seller?: ListingSeller | null; is_favourite?: boolean;
    offers_count?: number; favourites_count?: number;
    listing_fee?: number | string | null; featured_fee?: number | string | null;
    listing_fee_paid?: boolean; featured_fee_paid?: boolean;
}
export interface OfferEvent { id: number; type: string; amount?: number | string | null; message?: string | null; actor_name?: string | null; created_at: string }
export interface Offer {
    id: number; amount: number | string; message?: string | null; status: string;
    counter_amount?: number | string | null; counter_message?: string | null;
    expires_at?: string | null; created_at: string;
    listing: { id: number; title: string; expected_price: number | string; photo_url?: string | null; city?: string; status?: string };
    buyer: { id: number; name: string }; seller: { id: number; name: string };
    events?: OfferEvent[]; deal_id?: number | null; conversation_id?: number | null;
}
export interface Deal {
    id: number; final_price: number | string; status: string;
    token_amount?: number | string | null; meeting_at?: string | null; meeting_location?: string | null;
    listing: { id?: number; title: string; photo_url?: string | null; expected_price?: number | string; city?: string };
    buyer: { id?: number; name: string; phone?: string | null; phone_masked?: string | null };
    seller: { id?: number; name: string; phone?: string | null; phone_masked?: string | null };
    offer?: Offer | null; is_buyer?: boolean; created_at: string;
    buyer_confirmed_at?: string | null; seller_confirmed_at?: string | null;
    cancelled_at?: string | null; cancel_reason?: string | null; completed_at?: string | null;
    my_review?: Review | null; other_review?: Review | null;
}
export interface Review { id: number; rating: number; comment?: string | null; reviewer_name?: string | null; created_at?: string }

export const km = (v?: number | string | null) => `${Number(v ?? 0).toLocaleString('en-IN')} km`;
export const fmtDate = (s?: string | null) => s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (s?: string | null) => s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
export const ownersLabel = (n?: number) => !n ? '—' : n === 1 ? '1st owner' : n === 2 ? '2nd owner' : n === 3 ? '3rd owner' : `${n} owners`;

export function FavouriteButton({ listingId, active, className = '' }: { listingId: number; active?: boolean; className?: string }) {
    return (
        <button type="button" aria-label={active ? 'Remove from favourites' : 'Save to favourites'} title={active ? 'Saved' : 'Save'}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); router.post(`/buy/${listingId}/favourite`, {}, { preserveScroll: true }); }}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full shadow-lg ring-1 transition active:scale-95 ${active ? 'bg-red-500 text-white ring-red-400' : 'bg-white/95 text-slate-600 ring-slate-200 hover:text-red-500'} ${className}`}>
            <Heart className={`h-5 w-5 ${active ? 'fill-current' : ''}`} />
        </button>
    );
}

export function ListingCard({ listing, showFavourite = true }: { listing: Listing; showFavourite?: boolean }) {
    const photo = listing.photo_url ?? listing.photos?.[0]?.url;
    return (
        <article className="rfx-card rfx-card-hover group relative flex min-w-0 flex-col overflow-hidden">
            <Link href={`/buy/${listing.id}`} className="relative block">
                {photo ? (
                    <img src={photo} alt={listing.title} loading="lazy" className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                ) : (
                    <span className="grid aspect-[16/10] w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40">
                        {listing.vehicle_type === 'car' ? <Car className="h-16 w-16" /> : <Bike className="h-16 w-16" />}
                    </span>
                )}
                <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#001233]/55 to-transparent" />
                {listing.featured && (
                    <span className="absolute left-0 top-3 inline-flex items-center gap-1 rounded-r-full bg-amber-400 py-1 pl-3 pr-3.5 text-[11px] font-black uppercase tracking-wide text-amber-950 shadow-lg">
                        <Sparkles className="h-3.5 w-3.5" /> Featured
                    </span>
                )}
                {listing.status && listing.status !== 'live' && (
                    <span className="absolute bottom-3 left-3"><Badge value={listing.status} /></span>
                )}
                <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0047ab]">
                    {listing.vehicle_type === 'car' ? 'Car' : 'Bike'}
                </span>
            </Link>
            {showFavourite && <FavouriteButton listingId={listing.id} active={listing.is_favourite} className="absolute right-3 top-3 z-10" />}
            <div className="flex flex-1 flex-col p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <p className="text-[22px] font-black leading-none tracking-tight text-[#0047ab]">{inr(listing.expected_price)}</p>
                    {listing.negotiable && <Badge value="negotiable" />}
                </div>
                <Link href={`/buy/${listing.id}`} className="mt-2 line-clamp-2 font-black leading-snug text-[#001233] hover:text-[#0047ab]">{listing.title}</Link>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-bold text-slate-600">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">{listing.year}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><Gauge className="h-3.5 w-3.5 text-blue-600" />{km(listing.km_driven)}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><Fuel className="h-3.5 w-3.5 text-blue-600" />{listing.fuel === 'cng' ? 'CNG' : titleCase(listing.fuel)}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><Users className="h-3.5 w-3.5 text-blue-600" />{ownersLabel(listing.owners_count)}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[#0047ab]"><MapPin className="h-3.5 w-3.5" />{listing.area ? `${listing.area}, ` : ''}{listing.city}</span>
                </div>
                {listing.seller?.name && (
                    <p className="mt-auto flex items-center gap-1.5 pt-3.5 text-[13px] font-semibold text-slate-500">
                        <UserRound className="h-4 w-4 text-slate-400" /> {listing.seller.name}
                        {listing.created_at && <span className="ml-auto shrink-0 text-xs text-slate-400">{fmtDate(listing.created_at)}</span>}
                    </p>
                )}
            </div>
        </article>
    );
}

export function OfferTimeline({ events }: { events?: OfferEvent[] }) {
    if (!events?.length) return null;
    return (
        <ol className="mt-3 space-y-0 border-l-2 border-blue-100 pl-4">
            {events.map((ev) => (
                <li key={ev.id} className="relative pb-3 last:pb-0">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#0047ab] ring-4 ring-blue-50" />
                    <p className="text-[13px] font-bold text-slate-800">
                        {titleCase(ev.type)}{ev.amount ? <> · <span className="text-[#0047ab]">{inr(ev.amount)}</span></> : null}
                        {ev.actor_name && <span className="font-semibold text-slate-500"> by {ev.actor_name}</span>}
                    </p>
                    {ev.message && <p className="mt-0.5 text-[13px] font-medium leading-relaxed text-slate-500">“{ev.message}”</p>}
                    <p className="text-[11px] font-semibold text-slate-400">{fmtDateTime(ev.created_at)}</p>
                </li>
            ))}
        </ol>
    );
}
