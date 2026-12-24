import { Head, Link } from '@inertiajs/react';
import { Bike, CalendarClock, Handshake } from 'lucide-react';
import { fmtDateTime, type Deal } from '@/components/marketplace-ui';
import { Badge, Empty } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import { CustomerHead, CustomerTabs } from './shared';

export default function MyDeals({ deals }: { deals: Deal[] }) {
    return (
        <PublicLayout>
            <Head title="My deals" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My deals" subtitle="Accepted offers become deals — confirm the meeting, record the token and complete the handover together." />
                <CustomerTabs active="/my/deals" />
                {deals.length === 0 ? (
                    <div className="rfx-card">
                        <Empty title="No deals yet" text="When an offer is accepted — yours or one on your listing — the deal appears here with meeting and token steps." />
                        <p className="flex flex-wrap justify-center gap-2 pb-8">
                            <Link href="/my/offers?tab=received" className="rfx-btn rfx-btn-primary">Check my offers</Link>
                            <Link href="/buy" className="rfx-btn rfx-btn-outline">Browse marketplace</Link>
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {deals.map((d) => (
                            <article key={d.id} className="rfx-card rfx-card-hover overflow-hidden sm:flex">
                                <Link href={`/my/deals/${d.id}`} className="block shrink-0 sm:w-52">
                                    {d.listing.photo_url
                                        ? <img src={d.listing.photo_url} alt={d.listing.title} className="aspect-[16/9] h-full w-full object-cover sm:aspect-auto sm:min-h-40" />
                                        : <span className="grid aspect-[16/9] h-full w-full place-items-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40 sm:aspect-auto sm:min-h-40"><Bike className="h-12 w-12" /></span>}
                                </Link>
                                <div className="min-w-0 flex-1 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <Link href={`/my/deals/${d.id}`} className="font-black text-[#001233] hover:text-[#0047ab]">{d.listing.title}</Link>
                                            <p className="mt-0.5 text-[13px] font-semibold text-slate-500">
                                                {d.is_buyer ? `You are buying from ${d.seller.name}` : `You are selling to ${d.buyer.name}`} · deal started {fmtDateTime(d.created_at)}
                                            </p>
                                        </div>
                                        <span className="flex shrink-0 flex-wrap gap-1.5">
                                            <span className="rf-badge bg-blue-100 text-blue-800">{d.is_buyer ? 'Buying' : 'Selling'}</span>
                                            <Badge value={d.status} />
                                        </span>
                                    </div>
                                    <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-1">
                                        <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">Final price</span>
                                            <span className="text-2xl font-black text-[#0047ab]">{inr(d.final_price)}</span></p>
                                        {d.token_amount ? (
                                            <p><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-slate-400">Token recorded</span>
                                                <span className="text-lg font-black text-teal-700">{inr(d.token_amount)}</span></p>
                                        ) : null}
                                        {d.meeting_at && (
                                            <p className="inline-flex items-center gap-1.5 pb-1 text-sm font-bold text-slate-600"><CalendarClock className="h-4 w-4 text-blue-600" /> Meeting {fmtDateTime(d.meeting_at)}</p>
                                        )}
                                    </div>
                                    <Link href={`/my/deals/${d.id}`} className="rfx-btn rfx-btn-primary mt-4 !px-4 !py-2"><Handshake className="h-4 w-4" /> Open deal</Link>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </PublicLayout>
    );
}
