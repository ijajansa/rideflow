import { Head, Link, router, useForm } from '@inertiajs/react';
import { Ban, Check, CheckCheck, HandCoins, Info, Phone, SendHorizonal } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { fmtDateTime } from '@/components/marketplace-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import { CustomerTabs } from './shared';

interface Message { id: number; body?: string | null; type: string; amount?: number | string | null; sender_id: number; created_at: string; read_at?: string | null }
interface Props {
    conversation: {
        id: number;
        listing: { id?: number; title: string; photo_url?: string | null; expected_price?: number | string; city?: string; status?: string };
        other_user: { id: number; name: string; phone_masked?: string | null; phone?: string | null };
    };
    messages: Message[]; me_id: number;
}

export default function Conversation({ conversation, messages, me_id }: Props) {
    const form = useForm({ body: '' });
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const t = setInterval(() => router.reload({ only: ['messages'] }), 5000);
        return () => clearInterval(t);
    }, []);
    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length]);

    const send = () => {
        if (!form.data.body.trim()) return;
        form.post(`/my/chats/${conversation.id}/messages`, { preserveScroll: true, onSuccess: () => form.reset('body') });
    };
    const { listing, other_user: other } = conversation;

    return (
        <PublicLayout>
            <Head title={`Chat with ${other.name}`} />
            <div className="rfx-wrap max-w-[860px] pb-6 pt-8">
                <CustomerTabs active="/my/chats" />
                <div className="rfx-card overflow-hidden">
                    {/* Header */}
                    <div className="rf-han-gradient flex items-center gap-3.5 px-4 py-4 text-white sm:px-5">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-lg font-black ring-1 ring-white/25">{other.name.charAt(0)}</span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-black">{other.name}</p>
                            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-blue-200">
                                <Phone className="h-3.5 w-3.5 shrink-0" />
                                {other.phone ? <a href={`tel:${other.phone}`} className="text-white underline">{other.phone}</a> : (other.phone_masked ?? 'Phone hidden')}
                            </p>
                        </div>
                        <button onClick={() => { if (window.confirm(`Block ${other.name}? They will no longer be able to message you.`)) router.post(`/my/chats/${conversation.id}/block`, {}, { preserveScroll: true }); }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-[13px] font-extrabold ring-1 ring-white/25 transition hover:bg-red-500">
                            <Ban className="h-4 w-4" /> Block
                        </button>
                    </div>
                    <Link href={listing.id ? `/buy/${listing.id}` : '/buy'} className="flex items-center gap-3.5 border-b border-slate-100 bg-blue-50/60 px-4 py-3 transition hover:bg-blue-50 sm:px-5">
                        {listing.photo_url && <img src={listing.photo_url} alt="" className="h-12 w-[68px] shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />}
                        <span className="min-w-0 flex-1">
                            <b className="block truncate text-[#001233]">{listing.title}</b>
                            <span className="text-[13px] font-semibold text-slate-500">{listing.city ? `${listing.city} · ` : ''}View listing →</span>
                        </span>
                        {listing.expected_price !== undefined && <span className="shrink-0 text-lg font-black text-[#0047ab]">{inr(listing.expected_price)}</span>}
                    </Link>

                    {/* Messages */}
                    <div className="max-h-[55vh] space-y-3 overflow-y-auto bg-[#f6f9fd] px-4 py-5 sm:px-5">
                        {messages.length === 0 && (
                            <p className="py-8 text-center text-sm font-semibold text-slate-400">No messages yet — say hello and ask about the vehicle.</p>
                        )}
                        {messages.map((m) => {
                            const mine = m.sender_id === me_id;
                            if (m.type !== 'text' && m.type !== 'message') {
                                return (
                                    <div key={m.id} className="flex justify-center">
                                        <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center shadow-sm">
                                            <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[.12em] text-amber-700">
                                                <HandCoins className="h-4 w-4" /> {titleCase(m.type)}
                                            </p>
                                            {m.amount ? <p className="mt-1 text-xl font-black text-[#001233]">{inr(m.amount)}</p> : null}
                                            {m.body && <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-600">{m.body}</p>}
                                            <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{mine ? 'You' : other.name} · {fmtDateTime(m.created_at)}</p>
                                        </div>
                                    </div>
                                );
                            }
                            return (
                                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[82%] rounded-[20px] px-4 py-2.5 shadow-sm sm:max-w-[70%] ${mine ? 'rounded-br-md bg-[#0047ab] text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200/70'}`}>
                                        <p className="whitespace-pre-line break-words text-[15px] font-medium leading-relaxed">{m.body}</p>
                                        <p className={`mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold ${mine ? 'text-blue-200' : 'text-slate-400'}`}>
                                            {fmtDateTime(m.created_at)}
                                            {mine && (m.read_at ? <CheckCheck className="h-3.5 w-3.5 text-sky-300" /> : <Check className="h-3.5 w-3.5" />)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={bottomRef} />
                    </div>

                    {/* Composer */}
                    <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-slate-100 p-3.5 sm:p-4">
                        <div className="flex items-end gap-2.5">
                            <textarea rows={1} className="rfx-input max-h-32 flex-1 resize-none" placeholder={`Message ${other.name.split(' ')[0]}…`}
                                value={form.data.body} onChange={(e) => form.setData('body', e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                            <button disabled={form.processing || !form.data.body.trim()} aria-label="Send message"
                                className="rfx-btn rfx-btn-primary shrink-0 !px-4 !py-3">
                                <SendHorizonal className="h-5 w-5" />
                            </button>
                        </div>
                        {form.errors.body && <span className="rf-error">{form.errors.body}</span>}
                        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                            <Info className="h-3.5 w-3.5 shrink-0" /> Messages update automatically · realtime socket chat coming in phase 10. Never pay an advance before seeing the vehicle.
                        </p>
                    </form>
                </div>
                <p className="mt-5"><Link href="/my/chats" className="text-sm font-extrabold text-[#0047ab] hover:underline">← All chats</Link></p>
            </div>
        </PublicLayout>
    );
}
