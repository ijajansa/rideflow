import { Head, Link } from '@inertiajs/react';
import { Bike, MessageCircle } from 'lucide-react';
import { fmtDateTime } from '@/components/marketplace-ui';
import { Empty } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import { CustomerHead, CustomerTabs } from './shared';

interface Conversation {
    id: number;
    listing: { id?: number; title: string; photo_url?: string | null; expected_price?: number | string };
    other_user: { id?: number; name: string };
    last_message?: string | null; last_message_at?: string | null; unread_count?: number;
}

export default function Conversations({ conversations }: { conversations: Conversation[] }) {
    return (
        <PublicLayout>
            <Head title="My chats" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My chats" subtitle="Conversations with buyers and sellers from the marketplace — newest message first." />
                <CustomerTabs active="/my/chats" />
                {conversations.length === 0 ? (
                    <div className="rfx-card">
                        <Empty title="No chats yet" text="Tap “Chat with seller” on any listing, or wait for buyers to message you about yours." />
                        <p className="flex justify-center pb-8"><Link href="/buy" className="rfx-btn rfx-btn-primary">Browse marketplace</Link></p>
                    </div>
                ) : (
                    <div className="rfx-card divide-y divide-slate-100 overflow-hidden">
                        {conversations.map((c) => (
                            <Link key={c.id} href={`/my/chats/${c.id}`} className="flex items-center gap-3.5 px-4 py-4 transition hover:bg-blue-50/60 sm:px-5">
                                <span className="relative shrink-0">
                                    {c.listing.photo_url
                                        ? <img src={c.listing.photo_url} alt="" className="h-14 w-[76px] rounded-2xl object-cover ring-1 ring-slate-200" />
                                        : <span className="grid h-14 w-[76px] place-items-center rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 text-[#0047ab]/40"><Bike className="h-7 w-7" /></span>}
                                    {!!c.unread_count && (
                                        <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-black text-white ring-2 ring-white">{c.unread_count}</span>
                                    )}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-baseline gap-x-2">
                                        <b className="truncate text-[#001233]">{c.other_user.name}</b>
                                        <span className="truncate text-[13px] font-bold text-slate-500">{c.listing.title}</span>
                                        {c.listing.expected_price !== undefined && <span className="text-[13px] font-black text-[#0047ab]">{inr(c.listing.expected_price)}</span>}
                                    </span>
                                    <span className={`mt-0.5 block truncate text-sm ${c.unread_count ? 'font-extrabold text-slate-800' : 'font-medium text-slate-500'}`}>
                                        {c.last_message || 'Say hello 👋'}
                                    </span>
                                </span>
                                <span className="flex shrink-0 flex-col items-end gap-1">
                                    {c.last_message_at && <span className="text-xs font-bold text-slate-400">{fmtDateTime(c.last_message_at)}</span>}
                                    <MessageCircle className="h-5 w-5 text-blue-300" />
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </PublicLayout>
    );
}
