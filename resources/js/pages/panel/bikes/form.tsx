import { Head, Link, useForm } from '@inertiajs/react';
import { ImagePlus } from 'lucide-react';
import { useState } from 'react';
import { Field, PageHead } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Bike, Category, Store } from '@/types';

export default function BikeForm({ bike, stores, categories }: { bike: Bike | null; stores: Store[]; categories: Category[] }) {
    const base = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel';
    const [preview, setPreview] = useState<string | null>(bike?.image_url ?? null);
    const form = useForm({
        store_id: bike?.store_id ?? stores[0]?.id ?? '', category_id: bike?.category_id ?? categories[0]?.id ?? '',
        name: bike?.name ?? '', model: bike?.model ?? '', registration_number: bike?.registration_number ?? '',
        year: bike?.year ?? new Date().getFullYear(), fuel: bike?.fuel ?? 'petrol', transmission: bike?.transmission ?? 'manual',
        cc: bike?.cc ?? '', odometer: bike?.odometer ?? 0, insurance_expiry: bike?.insurance_expiry ?? '', puc_expiry: bike?.puc_expiry ?? '', rc_expiry: bike?.rc_expiry ?? '',
        status: bike?.status ?? 'available', gps_device_id: bike?.gps_device_id ?? '', description: bike?.description ?? '',
        image: null as File | null,
    });
    const cat = categories.find((c) => String(c.id) === String(form.data.category_id));
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (bike) form.transform((d) => ({ ...d, _method: 'put' })).post(`/panel/bikes/${bike.id}`, { forceFormData: true });
        else form.post(`${base}/bikes`, { forceFormData: true });
    };
    return (
        <PanelLayout>
            <Head title={bike ? `Edit ${bike.name}` : 'Add bike'} />
            <PageHead title={bike ? `Edit ${bike.name}` : 'Add a bike'} subtitle="Pricing comes from the category — set by the platform, shown below." action={<Link href={`${base}/bikes`} className="rf-btn rf-btn-ghost">← My bikes</Link>} />
            <form onSubmit={submit} className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
                <div className="rf-card p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Bike name" error={form.errors.name}><input required autoFocus value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" placeholder="Honda Activa 6G" /></Field>
                        <Field label="Model / variant" error={form.errors.model}><input value={form.data.model} onChange={(e) => form.setData('model', e.target.value)} className="rf-input" placeholder="Activa 6G DLX" /></Field>
                        <Field label="Store" error={form.errors.store_id}><select required value={form.data.store_id} onChange={(e) => form.setData('store_id', e.target.value)} className="rf-input">{stores.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.city}</option>)}</select></Field>
                        <Field label="Category (pricing)" error={form.errors.category_id}><select required value={form.data.category_id} onChange={(e) => form.setData('category_id', e.target.value)} className="rf-input">{categories.map((c) => <option key={c.id} value={c.id}>{c.name} — {inr(c.daily_price)}/day</option>)}</select></Field>
                        <Field label="Registration number" error={form.errors.registration_number}><input required value={form.data.registration_number} onChange={(e) => form.setData('registration_number', e.target.value.toUpperCase())} className="rf-input font-mono" placeholder="MH12AB1234" /></Field>
                        <Field label="Status" error={form.errors.status}><select value={form.data.status} onChange={(e) => form.setData('status', e.target.value)} className="rf-input"><option value="available">Available</option><option value="on_trip">On trip</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive (hidden)</option></select></Field>
                        <Field label="Year" error={form.errors.year}><input type="number" min={1990} max={new Date().getFullYear() + 1} value={form.data.year} onChange={(e) => form.setData('year', Number(e.target.value))} className="rf-input" /></Field>
                        <Field label="Odometer (km)" error={form.errors.odometer}><input type="number" min={0} required value={form.data.odometer} onChange={(e) => form.setData('odometer', Number(e.target.value))} className="rf-input" /></Field>
                        <Field label="Fuel" error={form.errors.fuel}><select value={form.data.fuel} onChange={(e) => form.setData('fuel', e.target.value)} className="rf-input"><option value="petrol">Petrol</option><option value="electric">Electric</option></select></Field>
                        <Field label="Transmission" error={form.errors.transmission}><select value={form.data.transmission} onChange={(e) => form.setData('transmission', e.target.value)} className="rf-input"><option value="manual">Manual</option><option value="automatic">Automatic</option></select></Field>
                        <Field label="Engine CC (blank for electric)" error={form.errors.cc}><input type="number" min={0} value={form.data.cc} onChange={(e) => form.setData('cc', e.target.value)} className="rf-input" placeholder="110" /></Field>
                        <Field label="GPS device ID (optional)" error={form.errors.gps_device_id}><input value={form.data.gps_device_id} onChange={(e) => form.setData('gps_device_id', e.target.value)} className="rf-input font-mono" placeholder="GPS-RF-0001" /></Field>
                        <Field label="Insurance expiry" error={form.errors.insurance_expiry}><input type="date" value={form.data.insurance_expiry} onChange={(e) => form.setData('insurance_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label="PUC expiry" error={form.errors.puc_expiry}><input type="date" value={form.data.puc_expiry} onChange={(e) => form.setData('puc_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label="Bike RC expiry" error={form.errors.rc_expiry}><input type="date" value={form.data.rc_expiry} onChange={(e) => form.setData('rc_expiry', e.target.value)} className="rf-input" /></Field>
                        <Field label="Description" error={form.errors.description} className="sm:col-span-2"><textarea rows={3} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className="rf-input" placeholder="Condition, accessories, helmet included…" /></Field>
                    </div>
                    <div className="mt-6 flex gap-2"><button disabled={form.processing} className="rf-btn rf-btn-han !px-6 !py-3">{form.processing ? 'Saving…' : bike ? 'Save bike' : 'Add bike to fleet'}</button><Link href={`${base}/bikes`} className="rf-btn rf-btn-ghost !py-3">Cancel</Link></div>
                </div>
                <div className="space-y-5">
                    <div className="rf-card overflow-hidden">
                        {preview ? <img src={preview} alt="Bike" className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] place-items-center bg-[#00285E] text-blue-400"><ImagePlus className="h-10 w-10" /></div>}
                        <div className="p-5">
                            <Field label={bike ? 'Replace photo' : 'Bike photo'} error={form.errors.image}>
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
                        </div>
                    )}
                </div>
            </form>
        </PanelLayout>
    );
}
