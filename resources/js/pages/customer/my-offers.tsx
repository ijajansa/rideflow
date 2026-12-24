import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowRightLeft, Bike, Check, HandCoins, Handshake, MapPin, MessageCircle, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { OfferTimeline, fmtDateTime, type Offer } from '@/components/marketplace-ui';
import { Badge, Empty } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import { CustomerHead, CustomerTabs } from './shared';

interface Props { sent: Offer[]; received: Offer[] }

function CounterForm({ offer }: { offer: Offer }) {
    const form = useForm({ amount: '', message: '' });
    return (
        <form onSubmit={(e) => { e.preventDefault(); form.post(`/my/offers/${offer.id}/counter`, { preserveScroll: true }); }}
            className="mt-3 grid gap-2.5 rounded-2xl bg-violet-50 p-3.5 ring-1 ring-violet-100 sm:grid-cols-[1fr_1.4fr_auto]">
            <label className="block"><span className="rfx-label">Counter price (₹)</span>
                <input type="number" min="1" className="rfx-input" placeholder={String(offer.amount)} value={form.data.amount} onChange={(e) => form.setData('amount', e.target.value)} required />
                {form.errors.amount && <span className="rf-error">{form.errors.amount}</span>}</label>
            <label className="block"><span className="rfx-label">Message</span>
                <input className="rfx-input" placeholder="Best I can do — serviced last month…" value={form.data.message} onChange={(e) => form.setData('message', e.target.value)} />
                {form.errors.message && <span className="rf-error">{form.errors.message}</span>}</label>
            <button disabled={form.processing} className="rfx-btn self-end bg-violet-600 font-extrabold text-white transition hover:bg-violet-500 disabled:opacity-50">
                <ArrowRightLeft className="h-4 w-4" /> Send counter
            </button>
        </form>
    );
}

function OfferCard({ offer, mode }: { offer: Offer; mode: 'sent' | 'received' }) {
    const [countering, setCountering] = useState(false);
    const act = (action: string, confirmMsg?: string) => {
        if (confirmMsg && !window.confirm(confirmMsg)) return;
        router.post(`/my/offers/${offer.id}/${action}`, {}, { preserveScroll: true });
    };
    const open = ['pending', 'countered', 'open'].includes(offer.status);
    return (
        <article className="rfx-card overflow-hidden sm:flex">
            <Link href={`/buy/${offer.listing.id}`} className="block shrink-0 sm:w-52">
                {offer.listing.photo_url
                    ? <img src={offer.listing.photo_url} alt={offer.listing.title} className="aspect-[16/9] h-full w-full object-cover sm:aspect-auto sm:min-h-44" />
                    : <span className="grid aspect-[16/9] h-full w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40 sm:aspect-auto sm:min-h-44"><Bike className="h-12 w-12" /></span>}
            </Link>
            <div className="min-w-0 flex-1 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                        <Link href={`/buy/${offer.listing.id}`} className="font-black text-[#001233] hover:text-[#0047ab]">{offer.listing.title}</Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[13px] font-semibold text-slate-500">
                            {offer.listing.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{offer.listing.city}</span>}
                            <span>Asking {inr(offer.listing.expected_price)}</span>
                            <span>{mode === 'received' ? `Buyer: ${offer.buyer.name}` : `Seller: ${offer.seller.name}`}</span>
                        </p>
                    </div>
                    <Badge value={offer.status} />
                </div>

                <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-1">
                    <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">{mode === 'received' ? 'Offer received' : 'Your offer'}</span>
                        <span className="text-2xl font-black text-[#0047ab]">{inr(offer.amount)}</span></p>
                    {offer.counter_amount && (
                        <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-violet-500">Counter price</span>
                            <span className="text-2xl font-black text-violet-700">{inr(offer.counter_amount)}</span></p>
                    )}
                    <p className="pb-1 text-[13px] font-semibold text-slate-400">
                        {fmtDateTime(offer.created_at)}{offer.expires_at && open ? ` · expires ${fmtDateTime(offer.expires_at)}` : ''}
                    </p>
                </div>
                {offer.message && <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">“{offer.message}”</p>}
                {offer.counter_message && <p className="mt-1 text-sm font-medium leading-relaxed text-violet-800">Counter note: “{offer.counter_message}”</p>}

                <OfferTimeline events={offer.events} />

                <div className="mt-4 flex flex-wrap gap-2">
                    {mode === 'received' && open && (
                        <>
                            <button onClick={() => act('accept', `Accept ${inr(offer.amount)} and start the deal?`)} className="rfx-btn bg-emerald-600 !px-4 !py-2 font-extrabold text-white transition hover:bg-emerald-500"><Check className="h-4 w-4" /> Accept offer</button>
                            <button onClick={() => setCountering(!countering)} className="rfx-btn bg-violet-600 !px-4 !py-2 font-extrabold text-white transition hover:bg-violet-500"><ArrowRightLeft className="h-4 w-4" /> Counter</button>
                            <button onClick={() => act('reject', 'Reject this offer?')} className="rfx-btn border border-red-200 bg-red-50 !px-4 !py-2 font-extrabold text-red-700 transition hover:bg-red-100"><X className="h-4 w-4" /> Reject</button>
                        </>
                    )}
                    {mode === 'sent' && offer.status === 'countered' && (
                        <button onClick={() => act('accept-counter', `Accept the counter price ${offer.counter_amount ? inr(offer.counter_amount) : ''} and start the deal?`)}
                            className="rfx-btn bg-emerald-600 !px-4 !py-2 font-extrabold text-white transition hover:bg-emerald-500"><Check className="h-4 w-4" /> Accept counter {offer.counter_amount ? inr(offer.counter_amount) : ''}</button>
                    )}
                    {mode === 'sent' && open && (
                        <button onClick={() => act('withdraw', 'Withdraw your offer?')} className="rfx-btn rfx-btn-outline !px-4 !py-2"><Undo2 className="h-4 w-4" /> Withdraw</button>
                    )}
                    {offer.conversation_id && (
                        <Link href={`/my/chats/${offer.conversation_id}`} className="rfx-btn rfx-btn-outline !px-4 !py-2"><MessageCircle className="h-4 w-4" /> Chat</Link>
                    )}
                    {offer.deal_id && (
                        <Link href={`/my/deals/${offer.deal_id}`} className="rfx-btn rfx-btn-primary !px-4 !py-2"><Handshake className="h-4 w-4" /> View deal</Link>
                    )}
                </div>
                {countering && mode === 'received' && open && <CounterForm offer={offer} />}
            </div>
        </article>
    );
}

export default function MyOffers({ sent, received }: Props) {
    const url = usePage().url;
    const tab = new URLSearchParams(url.split('?')[1] ?? '').get('tab') === 'sent' ? 'sent' : 'received';
    const offers = tab === 'sent' ? sent : received;
    return (
        <PublicLayout>
            <Head title="My offers" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My offers" subtitle="Negotiate here — accept, counter or walk away. An accepted offer becomes a deal with a meeting, token and handover." />
                <CustomerTabs active="/my/offers" />
                <div className="mb-5 flex flex-wrap gap-2">
                    {([['received', `Received · ${received.length}`], ['sent', `Sent · ${sent.length}`]] as const).map(([k, label]) => (
                        <Link key={k} href={`/my/offers?tab=${k}`} preserveScroll
                            className={`rfx-chip ${tab === k ? 'bg-[#0047ab] text-white shadow-[0_10px_24px_-10px_rgba(0,71,171,.8)]' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                            <HandCoins className="h-4 w-4" /> {label}
                        </Link>
                    ))}
                </div>
                {offers.length === 0 ? (
                    <div className="rfx-card">
                        <Empty title={tab === 'received' ? 'No offers received yet' : 'No offers sent yet'}
                            text={tab === 'received' ? 'When buyers offer on your listings, they land here for you to accept or counter.' : 'Find a bike or car you like and make your first offer.'} />
                        <p className="flex flex-wrap justify-center gap-2 pb-8">
                            <Link href="/buy" className="rfx-btn rfx-btn-primary">Browse marketplace</Link>
                            {tab === 'received' && <Link href="/sell" className="rfx-btn rfx-btn-outline">Sell a vehicle</Link>}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">{offers.map((o) => <OfferCard key={o.id} offer={o} mode={tab} />)}</div>
                )}
            </div>
        </PublicLayout>
    );
}
