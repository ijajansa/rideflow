import { AlertTriangle, Camera, CheckCircle2, Clock3 } from 'lucide-react';
import { Badge } from '@/components/rideflow-ui';
import { inr, titleCase } from '@/lib/format';
import type { Booking, Settlement, TripPhoto } from '@/types';
import { fmtDT } from '@/pages/customer/shared';

export const ANGLES = ['front', 'back', 'left', 'right'] as const;

export function TripTimeline({ b }: { b: Booking }) {
    const steps = [
        ['Booked', true],
        ['Confirmed', ['confirmed', 'on_trip', 'returned', 'settled', 'completed'].includes(b.status)],
        ['Trip started', !!b.trip_started_at],
        [b.vehicle_type === 'car' ? 'Car returned' : 'Bike returned', !!b.trip_ended_at],
        ['Deposit settled', !!b.settled_at],
        ['Completed', b.status === 'completed'],
    ] as const;
    return (
        <ol className="flex flex-wrap gap-x-1 gap-y-2">
            {steps.map(([label, done], i) => (
                <li key={label} className="flex items-center gap-1">
                    <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${done ? 'bg-[#0047ab] text-white' : 'bg-slate-100 text-slate-500'}`}>
                        {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />} {label}
                    </span>
                    {i < steps.length - 1 && <span className="h-0.5 w-3 rounded bg-blue-200" />}
                </li>
            ))}
        </ol>
    );
}

export function PhotoGrid({ photos, phase }: { photos?: TripPhoto[]; phase: 'start' | 'end' }) {
    const list = ANGLES.map((a) => (photos ?? []).find((p) => p.phase === phase && p.angle === a));
    if (!list.some(Boolean)) return null;
    return (
        <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                <Camera className="h-3.5 w-3.5" /> Trip {phase} photos
            </p>
            <div className="grid grid-cols-4 gap-2">
                {ANGLES.map((angle, i) => (
                    <figure key={angle} className="overflow-hidden rounded-xl ring-1 ring-blue-100">
                        {list[i] ? <a href={list[i]!.url} target="_blank" rel="noreferrer"><img src={list[i]!.url} alt={`${phase} ${angle}`} className="aspect-[4/3] w-full object-cover" /></a>
                            : <div className="grid aspect-[4/3] place-items-center bg-slate-100 text-[10px] font-bold text-slate-400">Missing</div>}
                        <figcaption className="bg-blue-50 py-1 text-center text-[10px] font-extrabold uppercase tracking-wide text-[#0047ab]">{angle}</figcaption>
                    </figure>
                ))}
            </div>
        </div>
    );
}

/** Side-by-side start vs end per angle for the condition check. */
export function ConditionCompare({ photos }: { photos?: TripPhoto[] }) {
    const get = (phase: string, angle: string) => (photos ?? []).find((p) => p.phase === phase && p.angle === angle);
    if (!(photos ?? []).length) return <p className="text-sm font-semibold text-slate-500">No trip photos uploaded yet.</p>;
    return (
        <div className="space-y-4">
            {ANGLES.map((angle) => (
                <div key={angle}>
                    <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">{angle} side</p>
                    <div className="grid grid-cols-2 gap-2">
                        {(['start', 'end'] as const).map((phase) => {
                            const photo = get(phase, angle);
                            return (
                                <figure key={phase} className="overflow-hidden rounded-xl ring-1 ring-blue-100">
                                    {photo ? <a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={`${angle} ${phase}`} className="aspect-[4/3] w-full object-cover" /></a>
                                        : <div className="grid aspect-[4/3] place-items-center bg-slate-100 text-xs font-bold text-slate-400">No {phase} photo</div>}
                                    <figcaption className={`py-1 text-center text-[10px] font-extrabold uppercase tracking-wide ${phase === 'start' ? 'bg-blue-50 text-[#0047ab]' : 'bg-violet-50 text-violet-700'}`}>Trip {phase}</figcaption>
                                </figure>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}

export function SettlementBreakup({ b, settlement }: { b: Booking; settlement: Settlement }) {
    return (
        <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-black">{inr(settlement.deposit)}</dd></div>
            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Extra hours ({settlement.extra_hours}h)</dt><dd className="font-bold text-red-600">− {inr(settlement.extra_hours_amount)}</dd></div>
            {(settlement.included_km != null || (settlement.extra_km ?? 0) > 0) && (
                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Km driven{settlement.driven_km != null ? ` (${settlement.driven_km} of ${settlement.included_km ?? 'unlimited'} included)` : ''}</dt>
                    <dd className="font-bold text-slate-700">{settlement.included_km != null ? `${settlement.km_per_day ?? ''} km/day` : 'Unlimited'}</dd></div>
            )}
            {(settlement.extra_km ?? 0) > 0 && (
                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Extra km ({settlement.extra_km} km × {inr(settlement.extra_km_charge)})</dt><dd className="font-bold text-red-600">− {inr(settlement.extra_km_amount)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Damage{settlement.accident_flag ? ' (accident)' : ''}</dt><dd className="font-bold text-red-600">− {inr(settlement.damage_amount)}</dd></div>
            {settlement.early_return_refund > 0 && (
                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Early-return refund</dt><dd className="font-bold text-emerald-600">+ {inr(settlement.early_return_refund)}</dd></div>
            )}
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
                <dt className="font-black">{settlement.extra_payable > 0 ? 'Extra payable by customer' : 'Refund to customer'}</dt>
                <dd className={`font-black ${settlement.extra_payable > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {inr(settlement.extra_payable > 0 ? settlement.extra_payable : settlement.refund_amount)}
                </dd>
            </div>
            {b.settled_at && <p className="text-xs font-semibold text-slate-400">Settled {fmtDT(b.settled_at)} · {titleCase(b.settlement_method ?? '')} {b.settlement_reference ? `· ${b.settlement_reference}` : ''}</p>}
        </dl>
    );
}

export function OverdueBanner({ b, preview }: { b: Booking; preview?: Booking['overdue_preview'] }) {
    if (!b.is_overdue) return null;
    const p = preview ?? b.overdue_preview;
    return (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-800 ring-1 ring-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Overdue — return was due {fmtDT(b.ends_at)}.
                {p && p.extra_hours > 0 ? ` Extra hours so far: ${p.extra_hours}h = ${inr(p.extra_amount)} (after ${p.grace_minutes} min grace), adjusted from deposit.` : ' Within grace period, no extra charge yet.'}
            </span>
        </p>
    );
}

export function ExtensionList({ b }: { b: Booking }) {
    if (!(b.extensions ?? []).length) return null;
    return (
        <div className="space-y-2">
            {(b.extensions ?? []).map((e) => (
                <div key={e.id} className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
                    <p className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">Extend till {fmtDT(e.new_ends_at)}</span>
                        <span className="flex gap-1.5"><Badge value={e.status} /><Badge value={e.payment_status} /></span>
                    </p>
                    <p className="mt-1 font-semibold text-slate-500">{inr(e.amount)} ({e.price_breakdown}){e.reason ? ` · “${e.reason}”` : ''}{e.requester ? ` · by ${e.requester.name}` : ''}</p>
                </div>
            ))}
        </div>
    );
}
