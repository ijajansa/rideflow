import { Link, usePage } from '@inertiajs/react';
import { Bell, BellOff, CalendarCheck, MapPin, Package, Phone, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import type { SharedProps } from '@/types';

interface NewPartOrder {
    id: number; order_code: string; customer?: string; phone?: string; items?: string;
    store?: string; city?: string; fulfillment: string; total: number; url: string;
}
interface NewBooking {
    id: number; booking_code: string; source: string; customer?: string; phone?: string;
    bike?: string; registration?: string; store?: string; city?: string;
    starts_at: string; ends_at: string; delivery_type: string; total: number; url: string;
}

const fmtDT = (iso: string) => new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
});

/**
 * Dashboard live booking alerts for superadmin/vendor: polls
 * /{admin|panel}/new-bookings?since=… every 5s while on the dashboard,
 * pops a card (customer/bike/time) and beeps via WebAudio (no audio asset).
 * Browsers block audio before a user gesture, so the first click/keypress
 * unlocks the AudioContext; a mute toggle is remembered per browser.
 */
export function NewBookingAlerts() {
    const page = usePage<SharedProps>();
    const user = page.props.auth.user;
    const url = page.url.split('?')[0];
    const onDashboard = url === '/admin' || url === '/panel';
    const eligible = !!user && ['superadmin', 'vendor'].includes(user.role);
    const [popups, setPopups] = useState<NewBooking[]>([]);
    const [orderPopups, setOrderPopups] = useState<NewPartOrder[]>([]);
    const [muted, setMuted] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('rf-booking-sound-muted') === '1');
    const [soundReady, setSoundReady] = useState(false);
    const sinceRef = useRef<string | null>(null);
    const seenRef = useRef<Set<number>>(new Set());
    const seenOrdersRef = useRef<Set<number>>(new Set());
    const audioRef = useRef<AudioContext | null>(null);
    const mutedRef = useRef(muted);
    mutedRef.current = muted;

    const unlockAudio = useCallback(() => {
        try {
            audioRef.current ??= new (window.AudioContext || (window as any).webkitAudioContext)();
            if (audioRef.current.state === 'suspended') void audioRef.current.resume();
            setSoundReady(audioRef.current.state === 'running');
        } catch { /* audio unsupported — popup still shows */ }
    }, []);

    const beep = useCallback(() => {
        if (mutedRef.current) return;
        try {
            unlockAudio();
            const ctx = audioRef.current;
            if (!ctx || ctx.state !== 'running') return; // autoplay policy: visual popup only until first interaction
            [880, 1174.66].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine'; osc.frequency.value = freq;
                const t = ctx.currentTime + i * 0.16;
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
                osc.connect(gain).connect(ctx.destination);
                osc.start(t); osc.stop(t + 0.36);
            });
        } catch { /* never break the dashboard for a beep */ }
    }, [unlockAudio]);

    useEffect(() => {
        if (!eligible || !onDashboard) return;
        const unlock = () => unlockAudio();
        window.addEventListener('pointerdown', unlock);
        window.addEventListener('keydown', unlock);
        let stopped = false;
        const base = user!.role === 'superadmin' ? '/admin' : '/panel';
        const poll = async () => {
            try {
                const qs = sinceRef.current ? `?since=${encodeURIComponent(sinceRef.current)}` : '';
                const res = await fetch(`${base}/new-bookings${qs}`, { headers: { Accept: 'application/json' } });
                if (!res.ok || stopped) return;
                const data = await res.json();
                if (data.server_time) sinceRef.current = data.server_time;
                const fresh: NewBooking[] = (data.bookings ?? []).filter((b: NewBooking) => !seenRef.current.has(b.id));
                const freshOrders: NewPartOrder[] = (data.part_orders ?? []).filter((o: NewPartOrder) => !seenOrdersRef.current.has(o.id));
                if (fresh.length) {
                    fresh.forEach((b) => seenRef.current.add(b.id));
                    setPopups((prev) => [...fresh, ...prev].slice(0, 3));
                }
                if (freshOrders.length) {
                    freshOrders.forEach((o) => seenOrdersRef.current.add(o.id));
                    setOrderPopups((prev) => [...freshOrders, ...prev].slice(0, 3));
                }
                if (fresh.length || freshOrders.length) beep();
            } catch { /* offline blip — next poll retries */ }
        };
        void poll(); // baseline (no since) then every 5 seconds
        const timer = setInterval(poll, 5000);
        return () => {
            stopped = true; clearInterval(timer);
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        };
    }, [eligible, onDashboard, user, beep, unlockAudio]);

    if (!eligible || !onDashboard) return null;
    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        localStorage.setItem('rf-booking-sound-muted', next ? '1' : '0');
        if (!next) { unlockAudio(); setTimeout(beep, 60); }
    };

    return (
        <>
            <div className="fixed bottom-4 right-4 z-[60] flex items-center gap-2">
                {!muted && !soundReady && (
                    <button onClick={unlockAudio} className="rounded-full bg-[#001233] px-3.5 py-2 text-xs font-extrabold text-white shadow-lg">
                        Tap to enable alert sound
                    </button>
                )}
                <button onClick={toggleMute} aria-label={muted ? 'Unmute new-booking and parts-order sound' : 'Mute new-booking and parts-order sound'}
                    title={muted ? 'Booking + parts-order sound muted' : 'Booking + parts-order sound on'}
                    className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#0047ab] shadow-lg ring-1 ring-blue-100 transition hover:bg-blue-50">
                    {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
            </div>
            <div className="fixed bottom-[68px] right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3" aria-live="polite">
                {popups.map((b) => (
                    <article key={b.id} data-testid="new-booking-popup"
                        className="overflow-hidden rounded-2xl bg-white shadow-[0_24px_56px_-16px_rgba(0,18,51,.55)] ring-2 ring-[#0047ab]">
                        <div className="rf-han-gradient flex items-center gap-2.5 px-4 py-3 text-white">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/25">
                                <Bell className="h-5 w-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-black leading-tight">New booking · {b.booking_code}</p>
                                <p className="text-xs font-bold text-blue-200">{b.source === 'walk_in' ? 'Walk-in' : 'Online'} · pending verification</p>
                            </div>
                            <button onClick={() => setPopups((p) => p.filter((x) => x.id !== b.id))} aria-label="Dismiss"
                                className="rounded-lg p-1.5 text-blue-200 transition hover:bg-white/15 hover:text-white">
                                <X className="h-4.5 w-4.5" />
                            </button>
                        </div>
                        <Link href={b.url} className="block px-4 py-3.5 transition hover:bg-blue-50/70">
                            <p className="font-black text-slate-900">{b.customer} <span className="font-bold text-slate-400">booked</span> {b.bike}</p>
                            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
                                <CalendarCheck className="h-4 w-4 text-blue-600" /> Pickup {fmtDT(b.starts_at)} → {fmtDT(b.ends_at)}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
                                <MapPin className="h-4 w-4 text-blue-600" /> {b.store}, {b.city} · {b.registration}
                                {b.delivery_type === 'delivery' ? ' · doorstep delivery' : ' · self pickup'}
                            </p>
                            <p className="mt-2 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-[13px] font-bold text-slate-500">
                                    {b.phone && <><Phone className="h-3.5 w-3.5" /> {b.phone}</>}
                                </span>
                                <span className="text-base font-black text-[#0047ab]">{inr(b.total)}</span>
                            </p>
                            <span className="rf-btn rf-btn-han mt-3 w-full !py-2.5 text-sm">Verify documents & confirm →</span>
                        </Link>
                    </article>
                ))}
                {orderPopups.map((o) => (
                    <article key={`po-${o.id}`} data-testid="new-part-order-popup"
                        className="overflow-hidden rounded-2xl bg-white shadow-[0_24px_56px_-16px_rgba(0,18,51,.55)] ring-2 ring-amber-400">
                        <div className="rf-han-gradient flex items-center gap-2.5 px-4 py-3 text-white">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-400/25 ring-1 ring-amber-300/60">
                                <Package className="h-5 w-5 text-amber-300" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-black leading-tight">New parts order · {o.order_code}</p>
                                <p className="text-xs font-bold text-blue-200">{o.fulfillment === 'delivery' ? 'Home delivery' : 'Store pickup'} · stock reserved</p>
                            </div>
                            <button onClick={() => setOrderPopups((p) => p.filter((x) => x.id !== o.id))} aria-label="Dismiss"
                                className="rounded-lg p-1.5 text-blue-200 transition hover:bg-white/15 hover:text-white">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <Link href={o.url} className="block px-4 py-3.5 transition hover:bg-blue-50/70">
                            <p className="font-black text-slate-900">{o.customer} <span className="font-bold text-slate-400">ordered</span> {o.items}</p>
                            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-slate-500">
                                <MapPin className="h-4 w-4 text-blue-600" /> {o.store}, {o.city}
                            </p>
                            <p className="mt-2 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 text-[13px] font-bold text-slate-500">
                                    {o.phone && <><Phone className="h-3.5 w-3.5" /> {o.phone}</>}
                                </span>
                                <span className="text-base font-black text-[#0047ab]">{inr(o.total)}</span>
                            </p>
                            <span className="rf-btn rf-btn-han mt-3 w-full !py-2.5 text-sm">Confirm & pack →</span>
                        </Link>
                    </article>
                ))}
            </div>
        </>
    );
}

const urlBase64ToUint8Array = (base64: string) => {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

/**
 * "Enable booking push" — registers the service worker and subscribes this
 * browser for true web push (VAPID). Needs HTTPS + VAPID keys on the server;
 * shows an honest state when either is missing.
 */
export function PushSubscribeButton() {
    const { auth, vapidPublicKey } = usePage<SharedProps>().props;
    const [state, setState] = useState<'idle' | 'working' | 'on' | 'blocked' | 'unsupported'>('idle');
    const eligible = !!auth.user && ['superadmin', 'vendor'].includes(auth.user.role);

    useEffect(() => {
        if (!eligible || !('serviceWorker' in navigator) || !('PushManager' in window)) {
            setState('unsupported'); return;
        }
        navigator.serviceWorker.getRegistration('/sw.js')
            .then((reg) => reg?.pushManager.getSubscription())
            .then((sub) => { if (sub) setState('on'); })
            .catch(() => {});
    }, [eligible]);

    if (!eligible) return null;
    if (!vapidPublicKey) {
        return (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-white/5 px-3.5 py-2.5 text-xs font-bold text-slate-400" title="Set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (php artisan rideflow:vapid-keys) and serve over HTTPS to enable web push. Dashboard popup + email alerts work regardless.">
                <BellOff className="h-4 w-4 shrink-0" /> Booking push: not configured
            </p>
        );
    }
    const subscribe = async () => {
        setState('working');
        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') { setState('blocked'); return; }
            const reg = await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidPublicKey as string),
            });
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/push/subscriptions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                body: JSON.stringify(sub.toJSON()),
            });
            setState(res.ok ? 'on' : 'blocked');
        } catch { setState('blocked'); }
    };
    return (
        <button onClick={subscribe} disabled={state === 'working' || state === 'on' || state === 'unsupported'}
            className="mt-3 flex w-full items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-bold text-white transition hover:bg-white hover:text-[#0047ab] disabled:cursor-default disabled:opacity-70">
            <Bell className="h-4 w-4 shrink-0" />
            {state === 'on' ? 'Booking push on' : state === 'working' ? 'Enabling push…'
                : state === 'blocked' ? 'Push blocked in browser' : state === 'unsupported' ? 'Push unsupported here'
                : 'Enable booking push'}
        </button>
    );
}
