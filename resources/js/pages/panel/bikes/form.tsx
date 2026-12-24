import { Head, Link, useForm } from '@inertiajs/react';
import { Bike as BikeIcon, Car, ImagePlus } from 'lucide-react';
import { useState } from 'react';
import { Field, PageHead } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Bike, Category, Store } from '@/types';

export default function BikeForm({ bike, stores, categories }: { bike: Bike | null; stores: Store[]; categories: Category[] }) {
    const base = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel';
    const [preview, setPreview] = useState<string | null>(bike?.image_url ?? null);
    const initialType = bike?.vehicle_type ?? (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('vehicle_type') === 'car' ? 'car' : 'bike');
    const form = useForm({
        store_id: bike?.store_id ?? stores[0]?.id ?? '',
        vehicle_type: initialType as string,
        category_id: bike?.category_id ?? categories.find((c) => (c.vehicle_type ?? 'bike') === initialType)?.id ?? categories[0]?.id ?? '',
        name: bike?.name ?? '', model: bike?.model ?? '', registration_number: bike?.registration_number ?? '',
        year: bike?.year ?? new Date().getFullYear(), fuel: bike?.fuel ?? 'petrol', transmission: bike?.transmission ?? 'manual',
        cc: bike?.cc ?? '', seats: bike?.seats ?? 5, ac: bike?.ac ?? true, luggage_bags: bike?.luggage_bags ?? 2, doors: bike?.doors ?? 5,
        km_per_day: bike?.km_per_day ?? '', extra_km_charge: bike?.extra_km_charge ?? '',
        driver_available: bike?.driver_available ?? ('' as boolean | ''), driver_charge_per_day: bike?.driver_charge_per_day ?? '',
        fastag_note: bike?.fastag_note ?? '',
        odometer: bike?.odometer ?? 0, insurance_expiry: bike?.insurance_expiry ?? '', puc_expiry: bike?.puc_expiry ?? '', rc_expiry: bike?.rc_expiry ?? '',
        status: bike?.status ?? 'available', gps_device_id: bike?.gps_device_id ?? '', description: bike?.description ?? '',
        image: null as File | null,
    });
    const isCar = form.data.vehicle_type === 'car';
    const typeCategories = categories.filter((c) => (c.vehicle_type ?? 'bike') === form.data.vehicle_type);
    const cat = categories.find((c) => String(c.id) === String(form.data.category_id));
    const switchType = (t: 'bike' | 'car') => {
        form.setData('vehicle_type', t);
        const first = categories.find((c) => (c.vehicle_type ?? 'bike') === t);
        if (first) form.setData('category_id', first.id);
    };
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (bike) { form.transform((d) => ({ ...d, _method: 'put' })); form.post(`${base}/bikes/${bike.id}`, { forceFormData: true }); }
        else form.post(`${base}/bikes`, { forceFormData: true });
    };
    return (
        <PanelLayout>
            <Head title={bike ? `Edit ${bike.name}` : isCar ? 'Add car' : 'Add bike'} />
            <PageHead title={bike ? `Edit ${bike.name}` : isCar ? 'Add a car' : 'Add a bike'} subtitle="Pricing comes from the category — set by the platform, shown below. Car km/driver terms can be overridden per car." action={<Link href={`${base}/bikes?vehicle_type=${form.data.vehicle_type}`} className="rf-btn rf-btn-ghost">← My {isCar ? 'cars' : 'bikes'}</Link>} />
            <form onSubmit={submit} className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
                <div className="rf-card p-6">
                    <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:max-w-sm" role="tablist" aria-label="Vehicle type">
                        {([['bike', BikeIcon, 'Bike'], ['car', Car, 'Car']] as const).map(([t, Icon, label]) => (
                            <button key={t} type="button" role="tab" aria-selected={form.data.vehicle_type === t} onClick={() => switchType(t)}
                                className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black transition ${form.data.vehicle_type === t ? 'bg-[#0047ab] text-white' : 'text-slate-600 hover:bg-white'}`}>
                                <Icon className="h-4 w-4" /> {label}
                            </button>
                        ))}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label={isCar ? 'Car name' : 'Bike name'} error={form.errors.name}><input required autoFocus value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" placeholder={isCar ? 'Hyundai Creta SX(O)' : 'Honda Activa 6G'} /></Field>
                        <Field label="Model / variant" error={form.errors.model}><input value={form.data.model} onChange={(e) => form.setData('model', e.target.value)} className="rf-input" placeholder={isCar ? 'Creta SX(O) CRDi' : 'Activa 6G DLX'} /></Field>
                        <Field label="Store" error={form.errors.store_id}><select required value={form.data.store_id} onChange={(e) => form.setData('store_id', Number(e.target.value))} className="rf-input">{stores.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.city}</option>)}</select></Field>
                        <Field label="Category (pricing)" error={form.errors.category_id}><select required value={form.data.category_id} onChange={(e) => form.setData('category_id', Number(e.target.value))} className="rf-input">{typeCategories.map((c) => <option key={c.id} value={c.id}>{c.name} — {inr(c.daily_price)}/day</option>)}</select></Field>
                        <Field label="Registration number" error={form.errors.registration_number}><input required value={form.data.registration_number} onChange={(e) => form.setData('registration_number', e.target.value.toUpperCase())} className="rf-input font-mono" placeholder="MH12AB1234" /></Field>
                        <Field label="Status" error={form.errors.status}><select value={form.data.status} onChange={(e) => form.setData('status', e.target.value)} className="rf-input"><option value="available">Available</option><option value="on_trip">On trip</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive (hidden)</option></select></Field>
                        <Field label="Year" error={form.errors.year}><input type="number" min={1990} max={new Date().getFullYear() + 1} value={form.data.year} onChange={(e) => form.setData('year', Number(e.target.value))} className="rf-input" /></Field>
                        <Field label="Odometer (km)" error={form.errors.odometer}><input type="number" min={0} required value={form.data.odometer} onChange={(e) => form.setData('odometer', Number(e.target.value))} className="rf-input" /></Field>
                        <Field label="Fuel" error={form.errors.fuel}><select value={form.data.fuel} onChange={(e) => form.setData('fuel', e.target.value)} className="rf-input"><option value="petrol">Petrol</option>{isCar && <><option value="diesel">Diesel</option><option value="cng">CNG</option></>}<option value="electric">Electric</option></select></Field>
                        <Field label="Transmission" error={form.errors.transmission}><select value={form.data.transmission} onChange={(e) => form.setData('transmission', e.target.value)} className="rf-input"><option value="manual">Manual</option><option value="automatic">Automatic</option></select></Field>
                        <Field label="Engine CC (blank for electric)" error={form.errors.cc}><input type="number" min={0} value={form.data.cc} onChange={(e) => form.setData('cc', e.target.value)} className="rf-input" placeholder="110" /></Field>
                        <Field label="GPS device ID (optional)" error={form.errors.gps_device_id}><input value={form.data.gps_device_id} onChange={(e) => form.setData('gps_device_id', e.target.value)} className="rf-input font-mono" placeholder="GPS-RF-0001" /></Field>
                        {isCar && <>
                            <Field label="Seats" error={form.errors.seats}><input type="number" min={1} max={20} value={form.data.seats} onChange={(e) => form.setData('seats', Number(e.target.value))} className="rf-input" /></Field>
                            <Field label="Luggage bags" error={form.errors.luggage_bags}><input type="number" min={0} max={20} value={form.data.luggage_bags} onChange={(e) => form.setData('luggage_bags', Number(e.target.value))} className="rf-input" /></Field>
                            <Field label="Doors" error={form.errors.doors}><input type="number" min={2} max={6} value={form.data.doors} onChange={(e) => form.setData('doors', Number(e.target.value))} className="rf-input" /></Field>
                            <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-semibold text-slate-700"><input type="checkbox" checked={!!form.data.ac} onChange={(e) => form.setData('ac', e.target.checked)} className="h-4 w-4 accent-blue-500" /> Air conditioning (AC)</label>
                            <Field label={`Included km/day (blank = category ${cat?.km_per_day ?? 'unlimited'})`} error={form.errors.km_per_day}><input type="number" min={0} value={form.data.km_per_day} onChange={(e) => form.setData('km_per_day', e.target.value)} className="rf-input" placeholder={cat?.km_per_day ? String(cat.km_per_day) : 'Unlimited'} /></Field>
                            <Field label={`Extra km charge ₹/km (blank = category ${inr(cat?.extra_km_charge)})`} error={form.errors.extra_km_charge}><input type="number" min={0} step="0.5" value={form.data.extra_km_charge} onChange={(e) => form.setData('extra_km_charge', e.target.value)} className="rf-input" /></Field>
                            <Field label="Driver option" error={form.errors.driver_available}>
                                <select value={form.data.driver_available === '' ? '' : form.data.driver_available ? '1' : '0'}
                                    onChange={(e) => form.setData('driver_available', e.target.value === '' ? '' : e.target.value === '1')} className="rf-input">
                                    <option value="">Use category ({cat?.driver_available ? 'driver available' : 'self-drive only'})</option>
                                    <option value="1">Driver available for this car</option>
                                    <option value="0">Self-drive only</option>
                                </select>
                            </Field>
                            <Field label={`Driver charge ₹/day (blank = category ${inr(cat?.driver_charge_per_day)})`} error={form.errors.driver_charge_per_day}><input type="number" min={0} value={form.data.driver_charge_per_day} onChange={(e) => form.setData('driver_charge_per_day', e.target.value)} className="rf-input" /></Field>
                            <Field label="FASTag / toll note" error={form.errors.fastag_note} className="sm:col-span-2"><input value={form.data.fastag_note} onChange={(e) => form.setData('fastag_note', e.target.value)} className="rf-input" placeholder="FASTag fitted — tolls billed at actuals." /></Field>
                        </>}
                        <Field label="Insurance expiry" error={form.errors.insurance_expiry}><input type="date" value={form.data.insurance_expiry} onChange={(e) => form.setData('insurance_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label="PUC expiry" error={form.errors.puc_expiry}><input type="date" value={form.data.puc_expiry} onChange={(e) => form.setData('puc_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label={isCar ? 'Car RC expiry' : 'Bike RC expiry'} error={form.errors.rc_expiry}><input type="date" value={form.data.rc_expiry} onChange={(e) => form.setData('rc_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label="Description" error={form.errors.description} className="sm:col-span-2"><textarea rows={3} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className="rf-input" placeholder={isCar ? 'Condition, features, FASTag, sanitised…' : 'Condition, accessories, helmet included…'} /></Field>
                    </div>
                    <div className="mt-6 flex gap-2"><button disabled={form.processing} className="rf-btn rf-btn-han !px-6 !py-3">{form.processing ? 'Saving…' : bike ? `Save ${isCar ? 'car' : 'bike'}` : `Add ${isCar ? 'car' : 'bike'} to fleet`}</button><Link href={`${base}/bikes`} className="rf-btn rf-btn-ghost !py-3">Cancel</Link></div>
                </div>
                <div className="space-y-5">
                    <div className="rf-card overflow-hidden">
                        {preview ? <img src={preview} alt="Bike" className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] place-items-center bg-[#00285E] text-blue-400"><ImagePlus className="h-10 w-10" /></div>}
                        <div className="p-5">
                            <Field label={bike ? 'Replace photo' : isCar ? 'Car photo' : 'Bike photo'} error={form.errors.image}>
                                <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0] ?? null; form.setData('image', f); if (f) setPreview(URL.createObjectURL(f)); }} className="rf-input file:mr-3 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-1 file:text-xs file:font-bold file:text-blue-800" />
                            </Field>
                            <p className="mt-2 text-xs font-semibold text-slate-400">No photo? A category placeholder is shown publicly until you upload one.</p>
                        </div>
                    </div>
                    {cat && (
                        <div className="rounded-2xl bg-[#00285E] p-5 text-white">
                            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-blue-400">{cat.name} pricing (platform-set)</p>
                            <div className="mt-3 grid grid-cols-3 text-center">
                                {[['Hour', cat.hourly_price], ['Day', cat.daily_price], ['Week', cat.weekly_price]].map(([l, v]) => <div key={l as string}><p className="font-black text-blue-300">{inr(v as string)}</p><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">per {l}</p></div>)}
                            </div>
                            <p className="mt-3 border-t border-white/10 pt-3 text-sm font-semibold text-slate-300">Refundable deposit <b className="float-right text-white">{inr(cat.deposit_amount)}</b></p>
                            {isCar && <p className="mt-1.5 text-sm font-semibold text-slate-300">{cat.km_per_day ? `${cat.km_per_day} km/day included · extra ${inr(cat.extra_km_charge)}/km` : 'Unlimited km'}{cat.driver_available ? ` · driver ${inr(cat.driver_charge_per_day)}/day` : ' · self-drive only'}</p>}
                        </div>
                    )}
                </div>
            </form>
        </PanelLayout>
    );
}
