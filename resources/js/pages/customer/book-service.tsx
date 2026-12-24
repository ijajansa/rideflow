import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Bike, Car, CheckCircle2, Clock3, MapPin, ShieldCheck, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import PublicLayout from '@/layouts/public-layout';
import { inr } from '@/lib/format';
import type { ServicePackage, SharedProps, Store } from '@/types';

interface Props { stores: Store[]; packages: ServicePackage[] }

export default function BookService({ stores, packages }: Props) {
    const { auth } = usePage<SharedProps>().props;
    const [vehicleType, setVehicleType] = useState<'bike' | 'car'>('bike');
    const form = useForm({
        store_id: stores[0] ? String(stores[0].id) : '', vehicle_type: 'bike',
        vehicle_registration: '', vehicle_model: '', package_id: '', issue_description: '',
        scheduled_at: '', pickup_drop: 'none', pickup_address: '', odometer_in: '',
        customer_phone: auth.user?.phone ?? '',
    });
    const visiblePackages = useMemo(
        () => packages.filter((p) => (p.vehicle_type === vehicleType || p.vehicle_type === 'both')
            && (!p.store_id || String(p.store_id) === form.data.store_id)),
        [packages, vehicleType, form.data.store_id]);
    const selected = packages.find((p) => String(p.id) === form.data.package_id);
    const minDate = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);

    return (
        <PublicLayout>
            <Head title="Book a Service" />
            <section className="rf-han-gradient relative overflow-hidden text-white">
                <div className="rfx-dots absolute inset-0 opacity-40" />
                <div className="rfx-wrap relative py-12 sm:py-16">
                    <p className="rfx-eyebrow bg-white/10 text-blue-200 ring-1 ring-white/20"><Wrench className="h-3.5 w-3.5" /> RideFlow Servicing</p>
                    <h1 className="mt-4 max-w-2xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
                        Book a service for your bike or car.
                    </h1>
                    <p className="mt-3 max-w-xl text-[15px] font-medium leading-relaxed text-blue-100">
                        Pick a package or describe the issue. We inspect first and share an estimate —
                        <b className="text-white"> no work starts until you approve it</b>, and parts come from our own stocked shelves.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-2.5 text-sm font-bold">
                        {['Estimate approval before work', 'Genuine stocked spare parts', 'Pickup & drop available', 'GST bill with full breakup'].map((t) => (
                            <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 ring-1 ring-white/20">
                                <CheckCircle2 className="h-4 w-4 text-blue-300" /> {t}
                            </span>
                        ))}
                    </div>
                </div>
            </section>

            <div className="rfx-wrap grid items-start gap-6 py-8 lg:grid-cols-[1.15fr_.85fr] lg:py-12">
                <form onSubmit={(e) => { e.preventDefault(); form.post('/book-service'); }} className="rfx-card p-5 sm:p-7">
                    <h2 className="text-xl font-black text-[#001233]">Your vehicle &amp; slot</h2>
                    <div className="mt-5 grid grid-cols-2 gap-3">
                        {([['bike', Bike, 'Bike / scooter'], ['car', Car, 'Car']] as const).map(([value, Icon, label]) => (
                            <button key={value} type="button"
                                onClick={() => { setVehicleType(value); form.setData({ ...form.data, vehicle_type: value, package_id: '' }); }}
                                className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-extrabold ring-1 transition ${vehicleType === value ? 'bg-[#0047ab] text-white shadow-[0_12px_28px_-10px_rgba(0,71,171,.8)] ring-[#0047ab]' : 'bg-slate-50 text-slate-700 ring-slate-200 hover:ring-[#0047ab]'}`}>
                                <Icon className="h-5 w-5" /> {label}
                            </button>
                        ))}
                    </div>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="block">
                            <span className="rfx-label">Service centre</span>
                            <select className="rfx-input" value={form.data.store_id}
                                onChange={(e) => form.setData({ ...form.data, store_id: e.target.value, package_id: '' })} required>
                                {stores.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.city}</option>)}
                            </select>
                            {form.errors.store_id && <span className="rf-error">{form.errors.store_id}</span>}
                        </label>
                        <label className="block">
                            <span className="rfx-label">Date &amp; time slot</span>
                            <input type="datetime-local" min={minDate} className="rfx-input" value={form.data.scheduled_at}
                                onChange={(e) => form.setData('scheduled_at', e.target.value)} required />
                            {form.errors.scheduled_at && <span className="rf-error">{form.errors.scheduled_at}</span>}
                        </label>
                        <label className="block">
                            <span className="rfx-label">Registration number</span>
                            <input className="rfx-input uppercase" value={form.data.vehicle_registration}
                                onChange={(e) => form.setData('vehicle_registration', e.target.value)} placeholder="MH12AB1234" required />
                            {form.errors.vehicle_registration && <span className="rf-error">{form.errors.vehicle_registration}</span>}
                        </label>
                        <label className="block">
                            <span className="rfx-label">Vehicle model</span>
                            <input className="rfx-input" value={form.data.vehicle_model}
                                onChange={(e) => form.setData('vehicle_model', e.target.value)}
                                placeholder={vehicleType === 'bike' ? 'Honda Activa 6G' : 'Hyundai Creta'} />
                        </label>
                        <label className="block">
                            <span className="rfx-label">Odometer (km, optional)</span>
                            <input type="number" min="0" className="rfx-input" value={form.data.odometer_in}
                                onChange={(e) => form.setData('odometer_in', e.target.value)} placeholder="21400" />
                        </label>
                        <label className="block">
                            <span className="rfx-label">Phone</span>
                            <input className="rfx-input" value={form.data.customer_phone}
                                onChange={(e) => form.setData('customer_phone', e.target.value)} placeholder="+91 …" />
                        </label>
                        <label className="block sm:col-span-2">
                            <span className="rfx-label">Issue description {selected ? '(optional with a package)' : ''}</span>
                            <textarea rows={3} className="rfx-input" value={form.data.issue_description}
                                onChange={(e) => form.setData('issue_description', e.target.value)}
                                placeholder="e.g. Front brake noise, weak braking at low speed…" />
                            {form.errors.issue_description && <span className="rf-error">{form.errors.issue_description}</span>}
                        </label>
                        <label className="block">
                            <span className="rfx-label">Pickup / drop</span>
                            <select className="rfx-input" value={form.data.pickup_drop} onChange={(e) => form.setData('pickup_drop', e.target.value)}>
                                <option value="none">I will bring the vehicle</option>
                                <option value="pickup">Pickup from my address</option>
                                <option value="drop">Drop after service</option>
                                <option value="both">Pickup &amp; drop</option>
                            </select>
                        </label>
                        {form.data.pickup_drop !== 'none' && (
                            <label className="block">
                                <span className="rfx-label">Pickup address</span>
                                <input className="rfx-input" value={form.data.pickup_address}
                                    onChange={(e) => form.setData('pickup_address', e.target.value)} placeholder="Flat, street, area, pincode" />
                            </label>
                        )}
                    </div>
                    {auth.user?.role === 'customer' ? (
                        <button disabled={form.processing} className="rfx-btn rfx-btn-primary mt-6 w-full !py-3.5">
                            <Wrench className="h-4 w-4" /> Book this service
                        </button>
                    ) : (
                        <div className="mt-6 rounded-2xl bg-blue-50 px-4 py-4 text-center">
                            <p className="text-sm font-bold text-blue-900">Login as a customer to confirm your service booking.</p>
                            <Link href="/login" className="rfx-btn rfx-btn-primary mt-3">Login to book</Link>
                        </div>
                    )}
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-slate-400">
                        <ShieldCheck className="h-3.5 w-3.5" /> Estimate first — work starts only after your approval.
                    </p>
                </form>

                <div>
                    <h2 className="text-xl font-black text-[#001233]">Service packages</h2>
                    <p className="mt-1 text-sm font-medium text-slate-500">For your {vehicleType} at the selected centre. Prices are labour, ex-GST; parts are billed from stock if used.</p>
                    <div className="mt-4 space-y-3">
                        <button type="button" onClick={() => form.setData('package_id', '')}
                            className={`rfx-card w-full p-4 text-left transition ${form.data.package_id === '' ? 'ring-2 ring-[#0047ab]' : 'hover:ring-1 hover:ring-blue-200'}`}>
                            <b className="text-slate-900">No package — just fix my issue</b>
                            <span className="block text-sm font-medium text-slate-500">Describe the problem and we estimate after inspection.</span>
                        </button>
                        {visiblePackages.map((p) => (
                            <button key={p.id} type="button" onClick={() => form.setData('package_id', String(p.id))}
                                className={`rfx-card w-full p-4 text-left transition ${form.data.package_id === String(p.id) ? 'ring-2 ring-[#0047ab]' : 'hover:ring-1 hover:ring-blue-200'}`}>
                                <span className="flex items-start justify-between gap-3">
                                    <b className="text-slate-900">{p.name}</b>
                                    <span className="shrink-0 text-right"><b className="text-lg font-black text-[#0047ab]">{inr(p.price)}</b>
                                        <span className="block text-[11px] font-bold text-slate-400">+ GST</span></span>
                                </span>
                                <span className="mt-1 block text-sm font-medium leading-relaxed text-slate-500">{p.description}</span>
                                <span className="mt-2 flex items-center gap-3 text-xs font-extrabold text-slate-500">
                                    <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> ~{p.duration_minutes} min</span>
                                    {p.is_platform && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> All centres</span>}
                                </span>
                            </button>
                        ))}
                        {visiblePackages.length === 0 && (
                            <p className="rfx-card p-4 text-sm font-semibold text-slate-500">No packages for this vehicle at this centre yet — book with an issue description and we will estimate.</p>
                        )}
                    </div>
                    {selected && (
                        <div className="rf-han-gradient mt-4 rounded-[20px] p-5 text-white">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-blue-300">Selected package</p>
                            <div className="mt-1.5 flex items-end justify-between gap-3">
                                <b>{selected.name}</b>
                                <span className="text-right"><b className="text-2xl font-black">{inr(Number(selected.price) * 1.18)}</b>
                                    <span className="block text-xs font-semibold text-blue-200">incl. 18% GST · parts extra if used</span></span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </PublicLayout>
    );
}
