import { Head, Link, useForm } from '@inertiajs/react';
import { CalendarClock, LocateFixed, Pencil, ShieldAlert, Wrench } from 'lucide-react';
import { Badge, CarSpecs, ComplianceIcons, PageHead, VehicleBadge, vehiclePath } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr, titleCase } from '@/lib/format';
import type { Bike, Booking, ServiceJob, ServicePackage } from '@/types';

export default function BikeShow({ bike, bookings = [], serviceJobs = [], serviceCostTotal = 0, servicePackages = [] }:
    { bike: Bike; bookings?: Booking[]; serviceJobs?: ServiceJob[]; serviceCostTotal?: number; servicePackages?: ServicePackage[] }) {
    const serviceForm = useForm({ issue_description: '', package_id: '', mechanic_name: '' });
    const base = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel';
    const c = bike.category!;
    const isCar = bike.vehicle_type === 'car';
    const terms = bike.rental_terms;
    const rows: [string, string][] = [
        ['Registration', bike.registration_number], ['Model', bike.model ?? '—'], ['Year', String(bike.year ?? '—')],
        ['Fuel', titleCase(bike.fuel)], ['Transmission', titleCase(bike.transmission)], ['Engine', bike.cc ? `${bike.cc} cc` : 'Electric'],
        ...(isCar ? [
            ['Seats / AC', `${bike.seats ?? 5} seats · ${bike.ac ? 'AC' : 'Non-AC'}`],
            ['Luggage / doors', `${bike.luggage_bags ?? 0} bags · ${bike.doors ?? 4} doors`],
            ['Included km', terms?.km_per_day ? `${terms.km_per_day} km/day · extra ${inr(terms.extra_km_charge)}/km` : 'Unlimited'],
            ['Driver', terms?.driver_available ? `Available · ${inr(terms.driver_charge_per_day)}/day` : 'Self-drive only'],
            ...(bike.fastag_note ? [['FASTag / tolls', bike.fastag_note] as [string, string]] : []),
        ] as [string, string][] : []),
        ['Odometer', `${bike.odometer.toLocaleString('en-IN')} km`], ['Insurance expiry', bike.insurance_expiry ?? '—'],
        ['PUC expiry', bike.puc_expiry ?? '—'], ['RC expiry', bike.rc_expiry ?? '—'], ['GPS device', bike.gps_device_id ?? 'Not fitted'],
    ];
    return (
        <PanelLayout>
            <Head title={bike.name} />
            <PageHead title={bike.name} subtitle={`${bike.store?.name} · ${bike.store?.city}`} action={<div className="flex gap-2"><Link href={vehiclePath(bike)} className="rf-btn rf-btn-ghost">Public page</Link><Link href={`${base}/bikes/${bike.id}/edit`} className="rf-btn rf-btn-han"><Pencil className="h-4 w-4" /> Edit {isCar ? 'car' : 'bike'}</Link></div>} />
            <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_.8fr]">
                <div className="rf-card overflow-hidden">
                    <div className="relative"><img src={bike.image_url} alt={bike.name} className="aspect-[16/9] w-full object-cover" /><span className="absolute left-4 top-4 flex gap-1.5"><Badge value={bike.status} /><VehicleBadge type={bike.vehicle_type} /></span></div>
                    {isCar && <div className="px-6 pt-4"><CarSpecs bike={bike} /></div>}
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
                        {isCar && <p className="mt-1.5 text-sm font-semibold text-slate-300">{terms?.km_per_day ? `${terms.km_per_day} km/day included · extra ${inr(terms.extra_km_charge)}/km` : 'Unlimited km'}{terms?.driver_available ? ` · driver ${inr(terms.driver_charge_per_day)}/day` : ' · self-drive only'}</p>}
                    </div>
                    <div className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><LocateFixed className="h-5 w-5 text-blue-600" /> GPS tracking</h2>
                        <p className="mt-2 text-sm font-semibold text-slate-500">
                            {bike.gps_device_id ? <>Device <b className="text-slate-800">{bike.gps_device_id}</b> fitted.</> : 'No GPS device fitted yet.'}
                            {bike.is_immobilised && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-violet-800"><ShieldAlert className="h-3 w-3" /> Immobilised</span>}
                        </p>
                        <Link href={`${base}/gps/bikes/${bike.id}`} className="rf-btn rf-btn-han mt-4 w-full">Live location & {isCar ? 'car' : 'bike'} on/off</Link>
                    </div>
                    <div className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><Wrench className="h-5 w-5 text-blue-600" /> Servicing</h2>
                        <p className="mt-2 text-sm font-semibold text-slate-500">
                            Total service cost (delivered jobs): <b className="text-[#0047ab]">{inr(serviceCostTotal)}</b>
                            {serviceJobs.some((j) => !['delivered', 'cancelled'].includes(j.status)) && <> · open job card in the workshop — {isCar ? 'car' : 'bike'} stays in maintenance until delivery.</>}
                        </p>
                        {serviceJobs.length > 0 && (
                            <ul className="mt-3 space-y-2">{serviceJobs.map((j) => (
                                <li key={j.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
                                    <span><Link href={`${base}/job-cards/${j.id}`} className="text-sm font-bold text-[#0047ab] hover:underline">{j.job_code}</Link>
                                        <span className="block max-w-52 truncate text-xs font-semibold text-slate-500">{j.issue_description ?? 'Fleet service'}</span></span>
                                    <span className="flex items-center gap-2"><Badge value={j.status} /><b className="text-sm">{inr(j.grand_total)}</b></span>
                                </li>))}</ul>
                        )}
                        <form onSubmit={(e) => { e.preventDefault(); serviceForm.post(`${base}/bikes/${bike.id}/send-to-service`); }} className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                            <select className="rf-input" value={serviceForm.data.package_id} onChange={(e) => serviceForm.setData('package_id', e.target.value)}>
                                <option value="">No package — issue only</option>
                                {servicePackages.map((p) => <option key={p.id} value={p.id}>{p.name} · {inr(p.price)}</option>)}
                            </select>
                            <input className="rf-input" value={serviceForm.data.issue_description} onChange={(e) => serviceForm.setData('issue_description', e.target.value)} placeholder="Issue / work needed…" />
                            {serviceForm.errors.issue_description && <p className="rf-error">{serviceForm.errors.issue_description}</p>}
                            <button disabled={serviceForm.processing || bike.status === 'on_trip'} className="rf-btn rf-btn-han w-full">
                                <Wrench className="h-4 w-4" /> {bike.status === 'on_trip' ? 'On trip — service after return' : 'Send to service'}
                            </button>
                        </form>
                    </div>
                    <div className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><CalendarClock className="h-5 w-5 text-blue-600" /> Availability</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-500">Current status: <Badge value={bike.status} /></p>
                        <div className="mt-3"><ComplianceIcons compliance={bike.compliance} /></div>
                        {bookings.length === 0
                            ? <p className="mt-3 text-sm font-semibold text-slate-500">No upcoming bookings — this {isCar ? 'car' : 'bike'} is free.</p>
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
