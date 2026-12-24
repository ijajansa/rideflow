import { Link, usePage } from '@inertiajs/react';
import { Bike as BikeIcon, Car, CheckCircle2, AlertTriangle, Cog, Fuel, Leaf, Luggage, ShieldCheck, IdCard, Snowflake, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { titleCase } from '@/lib/format';
import { inr } from '@/lib/format';
import type { Bike, Compliance, Paginator, SharedProps } from '@/types';

export function Logo({ dark = false }: { dark?: boolean }) {
    return (
        <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-[13px] rf-han-gradient-soft text-white shadow-[0_8px_20px_-6px_rgba(0,71,171,.7)] ring-1 ring-white/30">
                <BikeIcon className="h-6 w-6" />
            </span>
            <span className={`leading-none ${dark ? 'text-white' : 'text-[#00285E]'}`}>
                <span className="block text-lg font-black tracking-tight">Ride<span className={dark ? "text-blue-300" : "text-blue-600"}>Flow</span></span>
                <span className={`block text-[10px] font-extrabold uppercase tracking-[.22em] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Rentals</span>
            </span>
        </Link>
    );
}

export function Flash() {
    const { flash } = usePage<SharedProps>().props;
    if (!flash?.success && !flash?.error) return null;
    return (
        <div className={`mb-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold ${flash.error ? 'border-red-200 bg-red-50 text-red-800' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
            {flash.error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />}
            <span>{flash.error || flash.success}</span>
        </div>
    );
}

export function PageHead({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
    return (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
                <h1 className="text-2xl font-black tracking-tight text-[#00285E] sm:text-3xl">{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: string; accent?: boolean }) {
    return (
        <div className={`rf-card p-5 ${accent ? 'rf-han-gradient !border-blue-600 text-white' : ''}`}>
            <p className={`text-[11px] font-extrabold uppercase tracking-[.12em] ${accent ? 'text-blue-200' : 'text-slate-500'}`}>{label}</p>
            <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
            {hint && <p className={`mt-1 text-xs font-semibold ${accent ? 'text-slate-300' : 'text-slate-500'}`}>{hint}</p>}
        </div>
    );
}

const badgeColors: Record<string, string> = {
    available: 'bg-emerald-100 text-emerald-800', active: 'bg-emerald-100 text-emerald-800',
    maintenance: 'bg-amber-100 text-amber-800',
    inactive: 'bg-slate-200 text-slate-600', pending: 'bg-amber-100 text-amber-800',
    confirmed: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-red-100 text-red-700',
    rejected: 'bg-red-100 text-red-700', completed: 'bg-blue-100 text-blue-800',
    on_trip: 'bg-blue-600 text-white', returned: 'bg-violet-100 text-violet-800',
    settled: 'bg-teal-100 text-teal-800', approved: 'bg-emerald-100 text-emerald-800',
    partially_refunded: 'bg-slate-200 text-slate-700', due: 'bg-amber-100 text-amber-800',
    paid: 'bg-emerald-100 text-emerald-800', pay_at_store: 'bg-amber-100 text-amber-800',
    refunded: 'bg-slate-200 text-slate-700', verified: 'bg-emerald-100 text-emerald-800',
    uploaded: 'bg-blue-100 text-blue-800', walk_in: 'bg-violet-100 text-violet-800', scheduled:'bg-amber-100 text-amber-800', out_for_delivery:'bg-blue-600 text-white', delivered:'bg-emerald-100 text-emerald-800', collected:'bg-teal-100 text-teal-800', delivery:'bg-blue-100 text-blue-800', return_pickup:'bg-violet-100 text-violet-800', online: 'bg-blue-100 text-blue-800', immobilise: 'bg-violet-100 text-violet-800', enable: 'bg-emerald-100 text-emerald-800', success: 'bg-emerald-100 text-emerald-800', failed: 'bg-red-100 text-red-700', blocked: 'bg-red-100 text-red-700', geofence: 'bg-amber-100 text-amber-800', overspeed: 'bg-red-100 text-red-700', offline: 'bg-slate-200 text-slate-700', overdue: 'bg-red-100 text-red-700', petrol: 'bg-slate-100 text-slate-700', electric: 'bg-teal-100 text-teal-800',
    booked: 'bg-blue-100 text-blue-800', received: 'bg-cyan-100 text-cyan-800', inspection: 'bg-amber-100 text-amber-800',
    in_progress: 'bg-blue-600 text-white', quality_check: 'bg-violet-100 text-violet-800', ready: 'bg-emerald-100 text-emerald-800',
    partial: 'bg-amber-100 text-amber-800', rental: 'bg-violet-100 text-violet-800', car: 'bg-slate-200 text-slate-700',
    bike: 'bg-blue-100 text-blue-800', both: 'bg-slate-100 text-slate-700', cash: 'bg-emerald-100 text-emerald-800',
    upi: 'bg-blue-100 text-blue-800', card: 'bg-violet-100 text-violet-800', purchase: 'bg-emerald-100 text-emerald-800',
    adjustment: 'bg-amber-100 text-amber-800', sale: 'bg-blue-100 text-blue-800', job_use: 'bg-violet-100 text-violet-800',
    job_return: 'bg-teal-100 text-teal-800', diesel: 'bg-slate-200 text-slate-700', cng: 'bg-emerald-100 text-emerald-800',
    self_drive: 'bg-blue-100 text-blue-800', with_driver: 'bg-violet-100 text-violet-800',
    live: 'bg-emerald-100 text-emerald-800', draft: 'bg-slate-200 text-slate-700',
    pending_approval: 'bg-amber-100 text-amber-800', sold: 'bg-violet-600 text-white',
    expired: 'bg-red-100 text-red-700', countered: 'bg-violet-100 text-violet-800',
    withdrawn: 'bg-slate-200 text-slate-600', meeting_confirmed: 'bg-blue-100 text-blue-800',
    token_recorded: 'bg-teal-100 text-teal-800', reported: 'bg-red-100 text-red-700',
    open: 'bg-blue-100 text-blue-800', accepted: 'bg-emerald-100 text-emerald-800',
    featured: 'bg-amber-400 text-amber-950', negotiable: 'bg-teal-100 text-teal-800',
    resolved: 'bg-emerald-100 text-emerald-800', dismissed: 'bg-slate-200 text-slate-600',
    spam: 'bg-red-100 text-red-700', misleading: 'bg-amber-100 text-amber-800',
    already_sold: 'bg-violet-100 text-violet-800', other: 'bg-slate-100 text-slate-700',
    placed: 'bg-amber-100 text-amber-800', packed: 'bg-violet-100 text-violet-800',
    ready_for_pickup: 'bg-teal-100 text-teal-800', pickup: 'bg-blue-100 text-blue-800',
    shop_sale: 'bg-blue-100 text-blue-800', shop_return: 'bg-teal-100 text-teal-800',
    chat: 'bg-blue-100 text-blue-800', phone: 'bg-emerald-100 text-emerald-800',
    manual: 'bg-slate-100 text-slate-700', automatic: 'bg-blue-100 text-blue-800', na: 'bg-slate-100 text-slate-500',
};
export function Badge({ value }: { value?: string | null }) {
    if (!value) return <span className="text-slate-400">—</span>;
    return <span className={`rf-badge ${badgeColors[value] ?? 'bg-slate-100 text-slate-700'}`}>{titleCase(value)}</span>;
}

export function Pagination<T>({ paginator, label = 'items' }: { paginator: Paginator<T>; label?: string }) {
    if (!paginator || paginator.total === 0) return null;
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm">
            <p className="font-semibold text-slate-500">Showing {paginator.from ?? 0}–{paginator.to ?? 0} of {paginator.total} {label}</p>
            <div className="flex flex-wrap gap-1.5">
                {paginator.links.map((l, i) => l.url ? (
                    <Link key={i} href={l.url} preserveScroll preserveState
                        className={`min-w-9 rounded-lg px-2.5 py-1.5 text-center text-[13px] font-bold ${l.active ? 'bg-blue-400 text-[#FFFFFF]' : 'bg-slate-100 text-slate-700 hover:bg-blue-100'}`}
                        dangerouslySetInnerHTML={{ __html: l.label }} />
                ) : (
                    <span key={i} className="min-w-9 rounded-lg bg-slate-50 px-2.5 py-1.5 text-center text-[13px] font-bold text-slate-300" dangerouslySetInnerHTML={{ __html: l.label }} />
                ))}
            </div>
        </div>
    );
}

export function Field({ label, error, children, className = '' }: { label: string; error?: string; children: ReactNode; className?: string }) {
    return (
        <label className={`block ${className}`}>
            <span className="rf-label">{label}</span>
            {children}
            {error && <span className="rf-error">{error}</span>}
        </label>
    );
}

export function Empty({ text, title }: { text: string; title?: string }) {
    return (
        <div className="px-4 py-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 ring-1 ring-blue-100">
                <BikeIcon className="h-7 w-7 text-[#0047ab]/50" />
            </span>
            {title && <p className="mt-3 font-black text-slate-800">{title}</p>}
            <p className="mx-auto mt-1.5 max-w-sm text-sm font-semibold leading-relaxed text-slate-500">{text}</p>
        </div>
    );
}

/** PUC / Insurance / RC status — icons only, colour-coded, tooltip + tiny label. */
export function ComplianceIcons({ compliance, size = 'md' }: { compliance?: Compliance; size?: 'sm'|'md' }) {
    if (!compliance) return null;
    const items = [
        { key: 'puc', label: 'PUC', icon: Leaf, item: compliance.puc },
        { key: 'insurance', label: 'Insurance', icon: ShieldCheck, item: compliance.insurance },
        { key: 'rc', label: 'RC', icon: IdCard, item: compliance.rc },
    ] as const;
    const tone = (st: string) => st === 'valid'
        ? 'bg-emerald-100 text-emerald-700 ring-emerald-200'
        : st === 'expiring' ? 'bg-amber-100 text-amber-700 ring-amber-200'
        : st === 'expired' ? 'bg-red-100 text-red-700 ring-red-200'
        : 'bg-slate-100 text-slate-500 ring-slate-200';
    const word = (st: string) => st === 'valid' ? 'Valid' : st === 'expiring' ? 'Expiring soon' : st === 'expired' ? 'Expired' : 'Not recorded';
    return (
        <span className="inline-flex items-center gap-1.5">
            {items.map(({ key, label, icon: Icon, item }) => (
                <span key={key} title={`${label}: ${word(item.status)}${item.expiry ? ` · till ${item.expiry}` : ''}`}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full ring-1 ${tone(item.status)} ${size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-1'}`}>
                    <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                    <span className={`${size === 'sm' ? 'text-[9px]' : 'text-[10px]'} font-extrabold uppercase tracking-wide`}>{label === 'Insurance' ? 'Ins.' : label}</span>
                </span>
            ))}
        </span>
    );
}

/** Phase 8: Bike / Car badge used on cards, bookings and backend lists. */
export function VehicleBadge({ type }: { type?: string | null }) {
    const isCar = type === 'car';
    return (
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide ${isCar ? 'bg-[#0047ab] text-white' : 'bg-blue-100 text-blue-800'}`}>
            {isCar ? <Car className="h-3.5 w-3.5" /> : <BikeIcon className="h-3.5 w-3.5" />} {isCar ? 'Car' : 'Bike'}
        </span>
    );
}

export const vehiclePath = (v: { id: number; vehicle_type?: string | null }) =>
    `${v.vehicle_type === 'car' ? '/cars' : '/bikes'}/${v.id}`;

/** Car spec icons: seats · AC · fuel · transmission · luggage. */
export function CarSpecs({ bike, className = '' }: { bike: Bike; className?: string }) {
    const items: [any, string][] = [
        [Users, `${bike.seats ?? 5} seats`],
        ...(bike.ac ? [[Snowflake, 'AC'] as [any, string]] : []),
        [Fuel, bike.fuel === 'cng' ? 'CNG' : titleCase(bike.fuel)],
        [Cog, titleCase(bike.transmission)],
        ...(bike.luggage_bags ? [[Luggage, `${bike.luggage_bags} bags`] as [any, string]] : []),
    ];
    return (
        <p className={`flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] font-semibold text-slate-500 ${className}`}>
            {items.map(([Icon, label]) => (
                <span key={label} className="flex items-center gap-1"><Icon className="h-3.5 w-3.5 text-blue-600" />{label}</span>
            ))}
        </p>
    );
}

/** Included-km + driver terms line for a vehicle (category terms, vehicle overrides applied). */
export function RentalTermsLine({ bike }: { bike: Bike }) {
    const t = bike.rental_terms;
    if (!t || (t.km_per_day === null && !t.driver_available)) return null;
    return (
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-[#0047ab]">
            {t.km_per_day !== null && <span>{t.km_per_day} km/day included · extra {inr(t.extra_km_charge)}/km</span>}
            {t.driver_available
                ? <span>Driver available · {inr(t.driver_charge_per_day)}/day</span>
                : bike.vehicle_type === 'car' && <span className="text-slate-400">Self-drive only</span>}
        </p>
    );
}

export function OpsStrip({ ops, base }: { ops?: Record<string, number>; base: string }) {
    if (!ops) return null;
    const items = [
        ['Pickups today', ops.today_pickups, `${base}/bookings?status=confirmed`],
        ['Returns today', ops.today_returns, `${base}/trips`],
        ['Deliveries today', ops.today_deliveries, `${base}/deliveries`],
        ['Return pickups', ops.today_return_pickups, `${base}/deliveries?kind=return_pickup`],
        ['Pending verifications', ops.pending_verifications, `${base}/bookings?status=pending`],
        ['Walk-ins today', ops.walk_ins_today, `${base}/bookings?source=walk_in`],
        ['Overdue', ops.overdue, `${base}/trips?filter=overdue`],
    ] as const;
    return (
        <div className="rf-han-gradient mt-6 rounded-3xl p-5 text-white">
            <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-300">Today&apos;s operations</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
                {items.map(([label, value, href]) => (
                    <Link key={label} href={href} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15 transition hover:bg-white/20">
                        <span className="block text-2xl font-black">{value ?? 0}</span>
                        <span className="text-xs font-bold text-blue-200">{label}</span>
                    </Link>
                ))}
            </div>
        </div>
    );
}
