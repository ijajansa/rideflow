import { Head, Link, router, useForm } from '@inertiajs/react';
import { Bike, CalendarClock, Check, CheckCircle2, Coins, Handshake, MapPin, Phone, Star, XCircle } from 'lucide-react';
import { useState } from 'react';
import { OfferTimeline, fmtDateTime, type Deal, type Review } from '@/components/marketplace-ui';
import { Badge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import { CustomerHead, CustomerTabs } from './shared';

const STEPS = [
    ['accepted', 'Accepted'], ['meeting_confirmed', 'Meeting'], ['token_recorded', 'Token'], ['completed', 'Completed'],
] as const;

function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
    return (
        <span className="inline-flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" disabled={!onPick} onClick={() => onPick?.(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    className={onPick ? 'transition hover:scale-110' : 'cursor-default'}>
                    <Star className={`h-7 w-7 ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
            ))}
        </span>
    );
}

function ReviewCard({ title, review }: { title: string; review: Review }) {
    return (
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
            <p className="text-[11px] font-extrabold uppercase tracking-[.12em] text-slate-400">{title}{review.reviewer_name ? ` · ${review.reviewer_name}` : ''}</p>
            <div className="mt-2"><Stars value={review.rating} /></div>
            {review.comment && <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">“{review.comment}”</p>}
        </div>
    );
}

export default function DealPage({ deal }: { deal: Deal }) {
    const [cancelling, setCancelling] = useState(false);
    const meetingForm = useForm({ meeting_at: deal.meeting_at?.slice(0, 16) ?? '', meeting_location: deal.meeting_location ?? '' });
    const tokenForm = useForm({ token_amount: deal.token_amount ? String(deal.token_amount) : '' });
    const cancelForm = useForm({ reason: '' });
    const reviewForm = useForm({ rating: 5, comment: '' });

    const cancelled = deal.status === 'cancelled';
    const completed = deal.status === 'completed';
    const stepIdx = cancelled ? -1 : Math.max(0, STEPS.findIndex(([k]) => k === deal.status));
    const other = deal.is_buyer ? deal.seller : deal.buyer;
    const myConfirmed = deal.is_buyer ? deal.buyer_confirmed_at : deal.seller_confirmed_at;
    const otherConfirmed = deal.is_buyer ? deal.seller_confirmed_at : deal.buyer_confirmed_at;

    return (
        <PublicLayout>
            <Head title={`Deal — ${deal.listing.title}`} />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="Deal details" subtitle={deal.is_buyer ? `You are buying from ${deal.seller.name}.` : `You are selling to ${deal.buyer.name}.`} />
                <CustomerTabs active="/my/deals" />

                <div className="rfx-card overflow-hidden sm:flex">
                    {deal.listing.photo_url
                        ? <img src={deal.listing.photo_url} alt={deal.listing.title} className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:min-h-48 sm:w-72" />
                        : <span className="grid aspect-[16/9] w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40 sm:aspect-auto sm:min-h-48 sm:w-72"><Bike className="h-16 w-16" /></span>}
                    <div className="min-w-0 flex-1 p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <h2 className="min-w-0 text-xl font-black text-[#001233]">{deal.listing.title}</h2>
                            <span className="flex shrink-0 flex-wrap gap-1.5">
                                <span className="rf-badge bg-blue-100 text-blue-800">{deal.is_buyer ? 'Buying' : 'Selling'}</span>
                                <Badge value={deal.status} />
                            </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                            <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">Final price</span>
                                <span className="text-3xl font-black text-[#0047ab]">{inr(deal.final_price)}</span></p>
                            {deal.token_amount ? (
                                <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">Token recorded</span>
                                    <span className="text-2xl font-black text-teal-700">{inr(deal.token_amount)}</span>
                                    <span className="block text-xs font-bold text-slate-500">Balance {inr(Number(deal.final_price) - Number(deal.token_amount))} at handover</span></p>
                            ) : null}
                        </div>
                        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-600">
                            <span>Buyer: <b className="text-slate-900">{deal.buyer.name}</b></span>
                            <span>Seller: <b className="text-slate-900">{deal.seller.name}</b></span>
                            {(other.phone || other.phone_masked) && (
                                <span className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4 text-[#0047ab]" />
                                    {other.phone ? <a href={`tel:${other.phone}`} className="font-extrabold text-[#0047ab]">{other.phone}</a> : other.phone_masked}
                                </span>
                            )}
                        </p>
                        {deal.meeting_at && (
                            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-slate-700">
                                <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4 text-blue-600" /> {fmtDateTime(deal.meeting_at)}</span>
                                {deal.meeting_location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-blue-600" /> {deal.meeting_location}</span>}
                            </p>
                        )}
                    </div>
                </div>

                {/* Stepper */}
                {cancelled ? (
                    <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-bold text-red-800">
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>This deal was cancelled{deal.cancelled_at ? ` on ${fmtDateTime(deal.cancelled_at)}` : ''}.{deal.cancel_reason ? ` Reason: ${deal.cancel_reason}` : ''}</span>
                    </div>
                ) : (
                    <ol className="mt-6 grid grid-cols-4">
                        {STEPS.map(([key, label], i) => (
                            <li key={key} className="relative flex flex-col items-center text-center">
                                {i > 0 && <span className={`absolute right-1/2 top-5 h-1 w-full -translate-y-1/2 rounded ${i <= stepIdx ? 'bg-[#0047ab]' : 'bg-slate-200'}`} />}
                                <span className={`relative z-10 grid h-10 w-10 place-items-center rounded-full text-sm font-black ring-4 ring-[#f6f9fd] ${i < stepIdx || completed ? 'bg-emerald-500 text-white' : i === stepIdx ? 'rf-han-gradient-soft text-white shadow-lg' : 'bg-slate-200 text-slate-500'}`}>
                                    {i < stepIdx || completed ? <Check className="h-5 w-5" /> : i + 1}
                                </span>
                                <span className={`mt-2 text-xs font-extrabold sm:text-sm ${i <= stepIdx ? 'text-[#001233]' : 'text-slate-400'}`}>{label}</span>
                            </li>
                        ))}
                    </ol>
                )}

                {!cancelled && !completed && (
                    <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
                        <form onSubmit={(e) => { e.preventDefault(); meetingForm.post(`/my/deals/${deal.id}/meeting`, { preserveScroll: true }); }} className="rfx-card p-5 sm:p-6">
                            <h3 className="flex items-center gap-2 font-black text-[#001233]"><CalendarClock className="h-5 w-5 text-[#0047ab]" /> Confirm the meeting</h3>
                            <p className="mt-1 text-sm font-medium text-slate-500">Agree a public place and time to inspect the vehicle and papers.</p>
                            <label className="mt-4 block"><span className="rfx-label">Date &amp; time</span>
                                <input type="datetime-local" className="rfx-input" value={meetingForm.data.meeting_at} onChange={(e) => meetingForm.setData('meeting_at', e.target.value)} required />
                                {meetingForm.errors.meeting_at && <span className="rf-error">{meetingForm.errors.meeting_at}</span>}</label>
                            <label className="mt-3 block"><span className="rfx-label">Meeting location</span>
                                <input className="rfx-input" placeholder="e.g. Baner main road, near City Mall" value={meetingForm.data.meeting_location} onChange={(e) => meetingForm.setData('meeting_location', e.target.value)} required />
                                {meetingForm.errors.meeting_location && <span className="rf-error">{meetingForm.errors.meeting_location}</span>}</label>
                            <button disabled={meetingForm.processing} className="rfx-btn rfx-btn-primary mt-4 w-full">{deal.meeting_at ? 'Update meeting' : 'Confirm meeting'}</button>
                        </form>

                        <div className="space-y-4">
                            <form onSubmit={(e) => { e.preventDefault(); tokenForm.post(`/my/deals/${deal.id}/token`, { preserveScroll: true }); }} className="rfx-card p-5 sm:p-6">
                                <h3 className="flex items-center gap-2 font-black text-[#001233]"><Coins className="h-5 w-5 text-teal-600" /> Record the token</h3>
                                <p className="mt-1 text-sm font-medium text-slate-500">Token is paid directly between buyer and seller — record the amount here so both sides have it in writing.</p>
                                <label className="mt-4 block"><span className="rfx-label">Token amount (₹)</span>
                                    <input type="number" min="1" className="rfx-input" placeholder="5000" value={tokenForm.data.token_amount} onChange={(e) => tokenForm.setData('token_amount', e.target.value)} required />
                                    {tokenForm.errors.token_amount && <span className="rf-error">{tokenForm.errors.token_amount}</span>}</label>
                                <button disabled={tokenForm.processing} className="rfx-btn mt-4 w-full bg-teal-600 font-extrabold text-white transition hover:bg-teal-500 disabled:opacity-50">Record token</button>
                            </form>

                            <div className="rfx-card p-5 sm:p-6">
                                <h3 className="flex items-center gap-2 font-black text-[#001233]"><Handshake className="h-5 w-5 text-[#0047ab]" /> Complete the handover</h3>
                                <ul className="mt-3 space-y-2 text-sm font-bold">
                                    <li className={`flex items-center gap-2 ${myConfirmed ? 'text-emerald-700' : 'text-slate-500'}`}>
                                        {myConfirmed ? <CheckCircle2 className="h-5 w-5" /> : <span className="h-5 w-5 rounded-full border-2 border-slate-300" />}
                                        You {myConfirmed ? `confirmed ${fmtDateTime(myConfirmed)}` : 'have not confirmed yet'}
                                    </li>
                                    <li className={`flex items-center gap-2 ${otherConfirmed ? 'text-emerald-700' : 'text-slate-500'}`}>
                                        {otherConfirmed ? <CheckCircle2 className="h-5 w-5" /> : <span className="h-5 w-5 rounded-full border-2 border-slate-300" />}
                                        {other.name} {otherConfirmed ? `confirmed ${fmtDateTime(otherConfirmed)}` : 'has not confirmed yet'}
                                    </li>
                                </ul>
                                <p className="mt-2 text-[13px] font-medium leading-relaxed text-slate-500">Both sides confirm after payment, keys and papers change hands. The listing is then marked sold.</p>
                                <button disabled={!!myConfirmed}
                                    onClick={() => { if (window.confirm('Confirm the deal is complete — payment, keys and papers exchanged?')) router.post(`/my/deals/${deal.id}/confirm-complete`, {}, { preserveScroll: true }); }}
                                    className="rfx-btn mt-4 w-full bg-emerald-600 font-extrabold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50">
                                    <Check className="h-4 w-4" /> {myConfirmed ? 'You confirmed — waiting for the other side' : 'Confirm completion'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {completed && (
                    <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
                        <div className="flex items-start gap-2.5 rounded-[20px] border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-900 lg:col-span-2">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            Deal completed{deal.completed_at ? ` on ${fmtDateTime(deal.completed_at)}` : ''}. {deal.is_buyer ? 'Enjoy your new ride — remember to transfer the RC at the RTO.' : 'Congratulations on the sale!'}
                        </div>
                        {!deal.my_review ? (
                            <form onSubmit={(e) => { e.preventDefault(); reviewForm.post(`/my/deals/${deal.id}/review`, { preserveScroll: true }); }} className="rfx-card p-5 sm:p-6">
                                <h3 className="font-black text-[#001233]">Rate {other.name}</h3>
                                <p className="mt-1 text-sm font-medium text-slate-500">How was dealing with the {deal.is_buyer ? 'seller' : 'buyer'}?</p>
                                <div className="mt-3"><Stars value={reviewForm.data.rating} onPick={(n) => reviewForm.setData('rating', n)} /></div>
                                {reviewForm.errors.rating && <span className="rf-error">{reviewForm.errors.rating}</span>}
                                <label className="mt-3 block"><span className="rfx-label">Comment</span>
                                    <textarea rows={3} className="rfx-input" placeholder="Honest description, smooth handover…" value={reviewForm.data.comment} onChange={(e) => reviewForm.setData('comment', e.target.value)} />
                                    {reviewForm.errors.comment && <span className="rf-error">{reviewForm.errors.comment}</span>}</label>
                                <button disabled={reviewForm.processing} className="rfx-btn rfx-btn-primary mt-4 w-full">Submit review</button>
                            </form>
                        ) : <ReviewCard title="Your review" review={deal.my_review} />}
                        {deal.other_review && <ReviewCard title={`${other.name}'s review of you`} review={deal.other_review} />}
                    </div>
                )}

                {deal.offer?.events && deal.offer.events.length > 0 && (
                    <div className="rfx-card mt-5 p-5 sm:p-6">
                        <h3 className="font-black text-[#001233]">How this deal was agreed</h3>
                        <OfferTimeline events={deal.offer.events} />
                    </div>
                )}

                {!cancelled && !completed && (
                    <div className="mt-6">
                        <button onClick={() => setCancelling(!cancelling)} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-400 transition hover:text-red-600">
                            <XCircle className="h-4 w-4" /> Cancel this deal
                        </button>
                        {cancelling && (
                            <form onSubmit={(e) => { e.preventDefault(); cancelForm.post(`/my/deals/${deal.id}/cancel`, { preserveScroll: true }); }}
                                className="mt-3 grid gap-2.5 rounded-[20px] border border-red-200 bg-red-50 p-4 sm:grid-cols-[1fr_auto]">
                                <label className="block"><span className="rfx-label !text-red-700">Reason for cancelling</span>
                                    <input className="rfx-input" placeholder="Vehicle condition not as described…" value={cancelForm.data.reason} onChange={(e) => cancelForm.setData('reason', e.target.value)} required />
                                    {cancelForm.errors.reason && <span className="rf-error">{cancelForm.errors.reason}</span>}</label>
                                <button disabled={cancelForm.processing} className="rfx-btn self-end bg-red-600 font-extrabold text-white transition hover:bg-red-500 disabled:opacity-50">Cancel deal</button>
                            </form>
                        )}
                    </div>
                )}
                <p className="mt-6"><Link href="/my/deals" className="text-sm font-extrabold text-[#0047ab] hover:underline">← All my deals</Link></p>
            </div>
        </PublicLayout>
    );
}
