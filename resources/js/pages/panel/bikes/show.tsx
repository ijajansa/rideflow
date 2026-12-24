import { Head, Link } from '@inertiajs/react';
import { CalendarClock, LocateFixed, Pencil, ShieldAlert } from 'lucide-react';
import { Badge, ComplianceIcons, PageHead } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Bike, Booking } from '@/types';

export default function BikeShow({ bike, bookings = [] }: { bike: Bike; bookings?: Booking[] }) {
    const base = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel';
    const c = bike.category!;
    const rows: [string, string][] = [
        ['Registration', bike.registration_number], ['Model', bike.model ?? '—'], ['Year', String(bike.year ?? '—')],
        ['Fuel', titleCase(bike.fuel)], ['Transmission', titleCase(bike.transmission)], ['Engine', bike.cc ? `${bike.cc} cc` : 'Electric'],
        ['Odometer', `${bike.odometer.toLocaleString('en-IN')} km`], ['Insurance expiry', bike.insurance_expiry ?? '—'],
        ['PUC expiry', bike.puc_expiry ?? '—'], ['RC expiry', bike.rc_expiry ?? '—'], ['GPS device', bike.gps_device_id ?? 'Not fitted'],
    ];
    return (
        <PanelLayout>
            <Head title={bike.name} />
            <PageHead title={bike.name} subtitle={`${bike.store?.name} · ${bike.store?.city}`} action={<div className="flex gap-2"><Link href={`/bikes/${bike.id}`} className="rf-btn rf-btn-ghost">Public page</Link><Link href={`${base}/bikes/${bike.id}/edit`} className="rf-btn rf-btn-han"><Pencil className="h-4 w-4" /> Edit bike</Link></div>} />
            <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_.8fr]">
                <div className="rf-card overflow-hidden">
                    <div className="relative"><img src={bike.image_url} alt={bike.name} className="aspect-[16/9] w-full object-cover" /><span className="absolute left-4 top-4"><Badge value={bike.status} /></span></div>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-6 sm:grid-cols-3">
                        {rows.map(([k, v]) => <div key={k}><dt className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">{k}</dt><dd className="mt-0.5 font-bold text-slate-800">{v}</dd></div>)}
                    </dl>
                    {bike.description && <p className="border-t border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600">{bike.description}</p>}
                </div>
                <div className="space-y-5">
                    <div className="rf-han-gradient rounded-2xl p-6 text-white">
                        <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-blue-400">{c.name} pricing</p>
                        <div className="mt-3 grid grid-cols-3 text-center">
                            {[['Hour', c.hourly_price], ['Day', c.daily_price], ['Week', c.weekly_price]].map(([l, v]) => <div key={l as string}><p className="text-lg font-black text-blue-300">{inr(v as string)}</p><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">per {l}</p></div>)}
                        </div>
                        <p className="mt-4 border-t border-white/10 pt-3 text-sm font-semibold text-slate-300">Refundable deposit <b className="float-right text-white">{inr(c.deposit_amount)}</b></p>
                        <p className="mt-1.5 text-sm font-semibold text-slate-300">Store delivery charge <b className="float-right text-white">{inr(bike.store?.delivery_charge)}</b></p>
                    </div>
                    <div className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><LocateFixed className="h-5 w-5 text-blue-600" /> GPS tracking</h2>
                        <p className="mt-2 text-sm font-semibold text-slate-500">
                            {bike.gps_device_id ? <>Device <b className="text-slate-800">{bike.gps_device_id}</b> fitted.</> : 'No GPS device fitted yet.'}
                            {bike.is_immobilised && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-violet-800"><ShieldAlert className="h-3 w-3" /> Immobilised</span>}
                        </p>
                        <Link href={`${base}/gps/bikes/${bike.id}`} className="rf-btn rf-btn-han mt-4 w-full">Live location & bike on/off</Link>
                    </div>
                    <div className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><CalendarClock className="h-5 w-5 text-blue-600" /> Availability</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-500">Current status: <Badge value={bike.status} /></p>
                        <div className="mt-3"><ComplianceIcons compliance={bike.compliance} /></div>
                        {bookings.length === 0
                            ? <p className="mt-3 text-sm font-semibold text-slate-500">No upcoming bookings — this bike is free.</p>
                            : <ul className="mt-3 space-y-2">{bookings.map((b) => (
                                <li key={b.id} className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-[13px] font-semibold text-blue-900">
                                    <b>{b.booking_code}</b> · {b.customer?.name}<br />
                                    {new Date(b.starts_at).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit' })} → {new Date(b.ends_at).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit' })}
                                </li>))}</ul>}
                    </div>
                </div>
            </div>
        </PanelLayout>
    );
}
