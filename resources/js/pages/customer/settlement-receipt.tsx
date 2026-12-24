import { Head, usePage } from '@inertiajs/react';
import { Printer } from 'lucide-react';
import { ComplianceIcons } from '@/components/rideflow-ui';
import { SettlementBreakup } from '@/components/trip-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, Settlement, SharedProps } from '@/types';
import { fmtDT } from './shared';

export default function SettlementReceipt({ booking: b, settlement }: { booking: Booking; settlement: Settlement }) {
    const { settings } = usePage<SharedProps>().props;
    return (
        <PublicLayout>
            <Head title={`Settlement ${b.booking_code}`} />
            <div className="mx-auto max-w-[720px] px-4 pb-6 pt-8 sm:px-7">
                <div className="rf-card overflow-hidden">
                    <div className="rf-han-gradient p-6 text-white">
                        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-200">{settings.site_name}</p>
                        <h1 className="mt-1 text-2xl font-black">Deposit settlement receipt</h1>
                        <p className="mt-1 text-sm font-semibold text-blue-100">{b.booking_code} · {titleCase(b.status)}{b.settlement_reference ? ` · ${b.settlement_reference}` : ''}</p>
                    </div>
                    <div className="p-6">
                        <div className="flex flex-wrap justify-between gap-2">
                            <div><p className="text-lg font-black">{b.bike?.name}</p>
                            <p className="text-sm font-semibold text-slate-500">{b.bike?.registration_number} · {b.store?.name}, {b.store?.city}</p></div>
                            <ComplianceIcons compliance={b.bike?.compliance} />
                        </div>
                        <dl className="mt-5 space-y-2.5 text-sm">
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Customer</dt><dd className="font-bold">{b.customer?.name} · {b.customer?.phone}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Booked</dt><dd className="font-bold">{fmtDT(b.starts_at)} → {fmtDT(b.ends_at)}</dd></div>
                            {b.trip_started_at && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Trip</dt><dd className="font-bold">{fmtDT(b.trip_started_at)}{b.trip_ended_at ? ` → ${fmtDT(b.trip_ended_at)}` : ''}</dd></div>}
                            {b.start_odometer != null && b.end_odometer != null && (
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Odometer</dt><dd className="font-bold">{b.start_odometer.toLocaleString('en-IN')} → {b.end_odometer.toLocaleString('en-IN')} km ({(b.end_odometer - b.start_odometer).toLocaleString('en-IN')} km)</dd></div>
                            )}
                            <div className="flex justify-between border-t border-slate-100 pt-3"><dt className="font-semibold text-slate-500">Rent ({b.price_breakdown})</dt><dd className="font-black">{inr(b.rent_amount)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Delivery</dt><dd className="font-bold">{Number(b.delivery_charge) ? inr(b.delivery_charge) : 'Free'}</dd></div>
                            {Number(b.driver_charge) > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver</dt><dd className="font-bold">{inr(b.driver_charge)}</dd></div>}
                            {b.included_km ? <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Included km</dt><dd className="font-extrabold text-[#0047ab]">{b.included_km} km · extra {inr(b.extra_km_charge)}/km</dd></div> : null}
                        </dl>
                        {(b.damage_items ?? []).length > 0 && (
                            <div className="mt-4">
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Damage deductions</p>
                                <ul className="mt-2 space-y-1.5 text-sm font-semibold text-slate-600">
                                    {(b.damage_items ?? []).map((d) => (
                                        <li key={d.id} className="flex justify-between rounded-lg bg-red-50 px-3 py-2"><span>{d.description}{d.angle ? ` (${d.angle})` : ''}{d.is_accident ? ' · accident' : ''}</span><span className="font-black text-red-700">{inr(d.amount)}</span></li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <div className="mt-5 border-t border-slate-100 pt-4"><SettlementBreakup b={b} settlement={settlement} /></div>
                        <p className="mt-5 text-xs font-semibold leading-relaxed text-slate-400">Refund is processed to the original payment method / as recorded above. Support: {settings.support_phone} · {settings.support_email}</p>
                        <button onClick={() => window.print()} className="rf-btn rf-btn-han no-print mt-5 w-full"><Printer className="h-4 w-4" /> Print / save PDF</button>
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
