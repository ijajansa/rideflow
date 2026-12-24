import { Head, Link, router } from '@inertiajs/react';
import { Ban, Check, CheckCheck, Flag, HandCoins, Handshake, ImagePlus, Info, Phone, SendHorizonal, Wifi, WifiOff, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fmtDateTime } from '@/components/marketplace-ui';
import PublicLayout from '@/layouts/public-layout';
import { getEcho, type ReverbConfig } from '@/lib/echo';
import { inr, titleCase } from '@/lib/format';
import { CustomerTabs } from './shared';

interface Message {
    id: number; body?: string | null; type: string; amount?: number | null;
    sender_id: number | null; created_at: string; read_at?: string | null;
    attachment_url?: string | null; attachment_name?: string | null; attachment_mime?: string | null;
}
interface ChatState {
    offer: { id: number; status: string; amount: number; counter_amount?: number | null; is_open: boolean } | null;
    deal: { id: number; status: string; final_price: number } | null;
}
interface Props {
    conversation: {
        id: number; buyer_id: number; seller_id: number;
        listing: { id?: number; title: string; photo_url?: string | null; expected_price?: number | string; city?: string; status?: string };
        other_user: { id: number; name: string; phone_masked?: string | null; phone?: string | null };
    };
    messages: Message[]; me_id: number; chat_state: ChatState; blocked: boolean; reverb: ReverbConfig;
}

const QUICK_REPLIES = ['Is this still available?', 'What is your final price?', 'Where is the vehicle located?', 'Can I come for a test ride/drive?'];

function csrf(): string {
    return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

export default function Conversation({ conversation, messages: initial, me_id, chat_state, blocked, reverb }: Props) {
    const [messages, setMessages] = useState<Message[]>(initial);
    const [state, setState] = useState<ChatState>(chat_state);
    const [body, setBody] = useState('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [live, setLive] = useState(false);
    const [typing, setTyping] = useState(false);
    const [online, setOnline] = useState(false);
    const [offerAmount, setOfferAmount] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);
    const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastTypingSent = useRef(0);
    const { listing, other_user: other } = conversation;
    const iAmBuyer = conversation.buyer_id === me_id;
    const lastId = messages.length ? messages[messages.length - 1].id : 0;

    const merge = useCallback((incoming: Message[]) => {
        setMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            incoming.forEach((m) => byId.set(m.id, { ...byId.get(m.id), ...m }));
            return [...byId.values()].sort((a, b) => a.id - b.id);
        });
    }, []);

    const poll = useCallback(async () => {
        try {
            const res = await fetch(`/my/chats/${conversation.id}/messages?after_id=${lastId}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            if (!res.ok) return;
            const data = await res.json();
            if (data.messages?.length) merge(data.messages);
            if (typeof data.unread_chat_count === 'number') {
                window.dispatchEvent(new CustomEvent('rideflow:unread-chats', { detail: data.unread_chat_count }));
            }
            if (data.chat_state) setState(data.chat_state);
        } catch { /* socket/poll retry next tick */ }
    }, [conversation.id, lastId, merge]);

    // Reverb socket (primary) — private conversation channel + presence.
    useEffect(() => {
        const echo = getEcho(reverb);
        if (!echo) return;
        const channel = echo.private(`conversation.${conversation.id}`);
        channel.listen('.message.sent', (e: { message: Message }) => { merge([e.message]); setTyping(false); if (e.message.sender_id !== me_id) setTimeout(() => poll(), 400); });
        channel.listen('.messages.read', (e: { reader_id: number; read_at: string }) => {
            if (e.reader_id !== me_id) {
                setMessages((prev) => prev.map((m) => (m.sender_id === me_id && !m.read_at ? { ...m, read_at: e.read_at } : m)));
            }
        });
        channel.listen('.offer.updated', () => poll());
        channel.listen('.deal.updated', () => poll());
        channel.listenForWhisper('typing', (e: { user_id: number }) => {
            if (e.user_id === me_id) return;
            setTyping(true);
            if (typingTimer.current) clearTimeout(typingTimer.current);
            typingTimer.current = setTimeout(() => setTyping(false), 2500);
        });
        const presence = echo.join(`presence-conversation.${conversation.id}`);
        presence.here((users: { id: number }[]) => setOnline(users.some((u) => u.id === other.id)))
            .joining((u: { id: number }) => { if (u.id === other.id) setOnline(true); })
            .leaving((u: { id: number }) => { if (u.id === other.id) setOnline(false); });
        const pusher = (echo as any).connector?.pusher;
        const onState = (s: { current: string }) => setLive(s.current === 'connected');
        pusher?.connection?.bind('state_change', onState);
        if (pusher?.connection?.state === 'connected') setLive(true);
        return () => {
            pusher?.connection?.unbind('state_change', onState);
            echo.leave(`conversation.${conversation.id}`);
            echo.leave(`presence-conversation.${conversation.id}`);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [conversation.id]);

    // Opening the thread marks it read server-side; sync the header badge.
    useEffect(() => { poll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Polling fallback whenever the socket is not live (shared hosting etc.).
    useEffect(() => {
        if (live) return;
        const t = setInterval(poll, 5000);
        return () => clearInterval(t);
    }, [live, poll]);

    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length, typing]);

    const whisperTyping = () => {
        const now = Date.now();
        if (now - lastTypingSent.current < 1500) return;
        lastTypingSent.current = now;
        try { getEcho(reverb)?.private(`conversation.${conversation.id}`).whisper('typing', { user_id: me_id }); } catch { /* fallback has no typing */ }
    };

    const send = async (text?: string) => {
        const value = (text ?? body).trim();
        if ((!value && !attachment) || sending) return;
        setSending(true); setError(null);
        const fd = new FormData();
        if (value) fd.append('body', value);
        if (attachment) fd.append('attachment', attachment);
        try {
            const res = await fetch(`/my/chats/${conversation.id}/messages`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-TOKEN': csrf() },
                body: fd,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.errors?.body?.[0] || data?.errors?.attachment?.[0] || data?.message || 'Message could not be sent.');
            if (data.message) merge([data.message]);
            setBody(''); setAttachment(null);
        } catch (e: any) {
            setError(e.message || 'Message could not be sent.');
        } finally { setSending(false); }
    };

    const offer = state.offer;
    const deal = state.deal;
    const submitOfferAction = () => {
        const amount = Number(offerAmount);
        if (!amount || amount < 100) { setError('Enter an offer amount of at least ₹100.'); return; }
        if (iAmBuyer && !offer?.is_open && listing.id) {
            router.post(`/buy/${listing.id}/offers`, { amount }, { preserveScroll: true, onSuccess: () => { setOfferAmount(''); poll(); } });
        } else if (!iAmBuyer && offer?.is_open) {
            router.post(`/my/offers/${offer.id}/counter`, { amount }, { preserveScroll: true, onSuccess: () => { setOfferAmount(''); poll(); } });
        }
    };

    return (
        <PublicLayout>
            <Head title={`Chat with ${other.name}`} />
            <div className="rfx-wrap max-w-[860px] pb-6 pt-6 sm:pt-8">
                <CustomerTabs active="/my/chats" />
                <div className="rfx-card overflow-hidden">
                    <div className="rf-han-gradient flex items-center gap-3 px-4 py-4 text-white sm:gap-3.5 sm:px-5">
                        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-lg font-black ring-1 ring-white/25">
                            {other.name.charAt(0)}
                            <span className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-[#0047ab] ${online ? 'bg-emerald-400' : 'bg-slate-400'}`} title={online ? 'Online now' : 'Offline'} />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-black">{other.name}</p>
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold text-blue-200">
                                <span>{typing ? 'typing…' : online ? 'Online now' : 'Offline'}</span>
                                <span className="inline-flex items-center gap-1">
                                    <Phone className="h-3.5 w-3.5 shrink-0" />
                                    {other.phone ? <a href={`tel:${other.phone}`} className="text-white underline">{other.phone}</a> : (other.phone_masked ?? 'Phone hidden')}
                                </span>
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black ${live ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-blue-200'}`}>
                                    {live ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                                    {live ? 'Live' : 'Reconnecting'}
                                </span>
                            </p>
                        </div>
                        {listing.id && (
                            <button onClick={() => { if (window.confirm('Report this listing to RideFlow?')) router.post(`/buy/${listing.id}/report`, { reason: 'other' }, { preserveScroll: true }); }}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-[13px] font-extrabold ring-1 ring-white/25 transition hover:bg-amber-500" aria-label="Report listing">
                                <Flag className="h-4 w-4" /> <span className="hidden sm:inline">Report</span>
                            </button>
                        )}
                        <button onClick={() => { if (window.confirm(`Block ${other.name}? They will no longer be able to message you.`)) router.post(`/my/chats/${conversation.id}/block`, {}, { preserveScroll: true }); }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-[13px] font-extrabold ring-1 ring-white/25 transition hover:bg-red-500" aria-label="Block user">
                            <Ban className="h-4 w-4" /> <span className="hidden sm:inline">Block</span>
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

                    {deal && (
                        <Link href={`/my/deals/${deal.id}`} className="flex items-center gap-2.5 border-b border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-800 sm:px-5">
                            <Handshake className="h-5 w-5 shrink-0" />
                            Deal {titleCase(deal.status)} at {inr(deal.final_price)} — open My Deals to confirm meeting, token and completion →
                        </Link>
                    )}
                    {blocked && (
                        <p className="border-b border-red-100 bg-red-50 px-4 py-3 text-sm font-extrabold text-red-700 sm:px-5">
                            Messaging is blocked between you two.
                        </p>
                    )}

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
                                            <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{m.sender_id ? (mine ? 'You' : other.name) : 'RideFlow'} · {fmtDateTime(m.created_at)}</p>
                                        </div>
                                    </div>
                                );
                            }
                            return (
                                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[82%] rounded-[20px] px-4 py-2.5 shadow-sm sm:max-w-[70%] ${mine ? 'rounded-br-md bg-[#0047ab] text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200/70'}`}>
                                        {m.attachment_url && (m.attachment_mime?.startsWith('image/')
                                            ? <a href={m.attachment_url} target="_blank" rel="noreferrer"><img src={m.attachment_url} alt={m.attachment_name ?? 'attachment'} className="mb-1.5 max-h-64 w-full rounded-xl object-cover" /></a>
                                            : <a href={m.attachment_url} target="_blank" rel="noreferrer" className={`mb-1 block break-all text-sm font-extrabold underline ${mine ? 'text-blue-100' : 'text-[#0047ab]'}`}>📎 {m.attachment_name ?? 'Attachment'}</a>)}
                                        {m.body && <p className="whitespace-pre-line break-words text-[15px] font-medium leading-relaxed">{m.body}</p>}
                                        <p className={`mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold ${mine ? 'text-blue-200' : 'text-slate-400'}`}>
                                            {fmtDateTime(m.created_at)}
                                            {mine && (m.read_at
                                                ? <span className="inline-flex items-center gap-0.5"><CheckCheck className="h-3.5 w-3.5 text-sky-300" /> Read</span>
                                                : <span className="inline-flex items-center gap-0.5"><Check className="h-3.5 w-3.5" /> Sent</span>)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                        {typing && (
                            <div className="flex justify-start">
                                <div className="rounded-[20px] rounded-bl-md bg-white px-4 py-2.5 text-sm font-bold text-slate-500 shadow-sm ring-1 ring-slate-200/70">
                                    {other.name.split(' ')[0]} is typing<span className="animate-pulse">…</span>
                                </div>
                            </div>
                        )}
                        <div ref={bottomRef} />
                    </div>

                    {/* Offer actions inside chat */}
                    {!deal && !blocked && (
                        <div className="border-t border-slate-100 bg-amber-50/60 px-4 py-3 sm:px-5">
                            {offer?.is_open ? (
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="text-sm font-extrabold text-amber-900">
                                        {offer.status === 'countered' && offer.counter_amount
                                            ? `Counter offer: ${inr(offer.counter_amount)} (your offer ${inr(offer.amount)})`
                                            : `Open offer: ${inr(offer.amount)}`}
                                    </span>
                                    {!iAmBuyer && (
                                        <>
                                            <button onClick={() => router.post(`/my/offers/${offer.id}/accept`, {}, { preserveScroll: true })} className="rfx-btn !bg-emerald-600 !px-4 !py-2 text-sm !text-white">Accept offer</button>
                                            <button onClick={() => router.post(`/my/offers/${offer.id}/reject`, {}, { preserveScroll: true, onSuccess: poll })} className="rfx-btn rfx-btn-outline !px-4 !py-2 text-sm">Decline</button>
                                        </>
                                    )}
                                    {iAmBuyer && offer.status === 'countered' && (
                                        <button onClick={() => router.post(`/my/offers/${offer.id}/accept-counter`, {}, { preserveScroll: true })} className="rfx-btn !bg-emerald-600 !px-4 !py-2 text-sm !text-white">Accept counter</button>
                                    )}
                                    {iAmBuyer && (
                                        <button onClick={() => router.post(`/my/offers/${offer.id}/withdraw`, {}, { preserveScroll: true, onSuccess: poll })} className="rfx-btn rfx-btn-outline !px-4 !py-2 text-sm">Withdraw</button>
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm font-bold text-amber-900">
                                    {iAmBuyer ? 'Interested? Make an offer right from this chat.' : 'No open offer yet — you can counter once the buyer offers.'}
                                </p>
                            )}
                            {(iAmBuyer ? !offer?.is_open : !!offer?.is_open) && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    <div className="relative">
                                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-slate-400">₹</span>
                                        <input type="number" min={100} inputMode="numeric" value={offerAmount}
                                            onChange={(e) => setOfferAmount(e.target.value)}
                                            placeholder={listing.expected_price ? String(Math.round(Number(listing.expected_price) * 0.95)) : 'Your offer'}
                                            className="rfx-input w-44 !py-2.5 !pl-7" aria-label="Offer amount" />
                                    </div>
                                    <button onClick={submitOfferAction} className="rfx-btn !bg-amber-500 !px-4 !py-2.5 text-sm !text-amber-950">
                                        <HandCoins className="h-4 w-4" /> {iAmBuyer ? 'Make offer' : 'Send counter'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="border-t border-slate-100 p-3.5 sm:p-4">
                        <div className="mb-2.5 flex flex-wrap gap-1.5">
                            {QUICK_REPLIES.map((q) => (
                                <button key={q} disabled={blocked || sending} onClick={() => send(q)}
                                    className="rounded-full bg-blue-50 px-3 py-1.5 text-[12.5px] font-extrabold text-[#0047ab] transition hover:bg-blue-100 disabled:opacity-50">
                                    {q}
                                </button>
                            ))}
                        </div>
                        {attachment && (
                            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-[13px] font-bold text-slate-700">
                                📎 {attachment.name}
                                <button onClick={() => setAttachment(null)} aria-label="Remove attachment" className="rounded-full bg-white p-1 text-slate-500 hover:text-red-600"><X className="h-3.5 w-3.5" /></button>
                            </p>
                        )}
                        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
                            <div className="flex items-end gap-2">
                                <label className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-blue-50 hover:text-[#0047ab] ${blocked ? 'pointer-events-none opacity-50' : ''}`} title="Attach photo or PDF (max 5 MB)">
                                    <ImagePlus className="h-5 w-5" />
                                    <input type="file" accept="image/*,.pdf" className="hidden"
                                        onChange={(e) => setAttachment(e.target.files?.[0] ?? null)} />
                                </label>
                                <textarea rows={1} disabled={blocked} className="rfx-input max-h-32 min-w-0 flex-1 resize-none"
                                    placeholder={blocked ? 'Messaging blocked' : `Message ${other.name.split(' ')[0]}…`}
                                    value={body}
                                    onChange={(e) => { setBody(e.target.value); whisperTyping(); }}
                                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                                <button disabled={sending || blocked || (!body.trim() && !attachment)} aria-label="Send message"
                                    className="rfx-btn rfx-btn-primary shrink-0 !px-4 !py-3">
                                    <SendHorizonal className="h-5 w-5" />
                                </button>
                            </div>
                        </form>
                        {error && <span className="rf-error">{error}</span>}
                        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                            <Info className="h-3.5 w-3.5 shrink-0" />
                            {live ? 'Realtime chat via secure socket.' : 'Socket unavailable — messages still update automatically.'}
                            {' '}Never pay an advance before seeing the vehicle and papers.
                        </p>
                    </div>
                </div>
                <p className="mt-5"><Link href="/my/chats" className="text-sm font-extrabold text-[#0047ab] hover:underline">← All chats</Link></p>
            </div>
        </PublicLayout>
    );
}
