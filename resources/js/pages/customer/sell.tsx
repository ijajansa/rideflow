import { Head, Link, useForm } from '@inertiajs/react';
import { Bike, Car, ImagePlus, Info, Save, SendHorizonal } from 'lucide-react';
import { useState } from 'react';
import type { Listing } from '@/components/marketplace-ui';
import { Badge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { CustomerHead, CustomerTabs } from './shared';

interface Props { listing: Listing | null; defaults: { vehicle_type?: string } }

export default function Sell({ listing, defaults }: Props) {
    const editing = !!listing;
    const [previews, setPreviews] = useState<string[]>([]);
    const form = useForm({
        vehicle_type: listing?.vehicle_type ?? defaults?.vehicle_type ?? 'bike',
        brand: listing?.brand ?? '', model: listing?.model ?? '', variant: listing?.variant ?? '',
        year: listing?.year ? String(listing.year) : '', km_driven: listing?.km_driven ? String(listing.km_driven) : '',
        fuel: listing?.fuel ?? 'petrol', transmission: listing?.transmission ?? 'manual',
        owners_count: listing?.owners_count ? String(listing.owners_count) : '1',
        registration_city: listing?.registration_city ?? '', registration_state: listing?.registration_state ?? '',
        insurance_valid_until: listing?.insurance_valid_until?.slice(0, 10) ?? '',
        expected_price: listing?.expected_price ? String(listing.expected_price) : '',
        negotiable: listing?.negotiable ?? true, description: listing?.description ?? '',
        city: listing?.city ?? '', area: listing?.area ?? '',
        contact_preference: listing?.contact_preference ?? 'both',
        photos: [] as File[], submit_action: 'publish',
    });
    const isCar = form.data.vehicle_type === 'car';
    const submit = (action: 'draft' | 'publish') => {
        form.transform((d) => ({ ...d, submit_action: action, ...(editing ? { _method: 'put' } : {}) }));
        form.post(editing ? `/my/listings/${listing.id}` : '/sell', { forceFormData: true });
    };
    const err = (k: keyof typeof form.data) => form.errors[k] && <span className="rf-error">{form.errors[k]}</span>;

    return (
        <PublicLayout>
            <Head title={editing ? 'Edit listing' : 'Sell your vehicle'} />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title={editing ? 'Edit your listing' : 'Sell your bike or car'}
                    subtitle="Good photos and an honest description sell faster. Buyers send offers and chat — you accept the price you like." />
                <CustomerTabs active="/my/listings" />

                {editing && (
                    <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900">
                        <span className="font-black">{listing.title}</span> <Badge value={listing.status} />
                        {listing.rejection_reason && <span className="text-red-700">Rejected: {listing.rejection_reason}</span>}
                        <Link href={`/buy/${listing.id}`} className="ml-auto font-extrabold text-[#0047ab] hover:underline">View listing →</Link>
                    </div>
                )}

                <form onSubmit={(e) => { e.preventDefault(); submit('publish'); }} className="rfx-card p-5 sm:p-7">
                    <div className="grid grid-cols-2 gap-3">
                        {([['bike', Bike, 'Bike / scooter'], ['car', Car, 'Car']] as const).map(([value, Icon, label]) => (
                            <button key={value} type="button"
                                onClick={() => form.setData({ ...form.data, vehicle_type: value, transmission: value === 'bike' ? 'manual' : form.data.transmission })}
                                className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-extrabold ring-1 transition ${form.data.vehicle_type === value ? 'bg-[#0047ab] text-white shadow-[0_12px_28px_-10px_rgba(0,71,171,.8)] ring-[#0047ab]' : 'bg-slate-50 text-slate-700 ring-slate-200 hover:ring-[#0047ab]'}`}>
                                <Icon className="h-5 w-5" /> {label}
                            </button>
                        ))}
                    </div>

                    <h2 className="mt-7 text-lg font-black text-[#001233]">Vehicle details</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block"><span className="rfx-label">Brand *</span>
                            <input className="rfx-input" placeholder={isCar ? 'Hyundai' : 'Honda'} value={form.data.brand} onChange={(e) => form.setData('brand', e.target.value)} required />{err('brand')}</label>
                        <label className="block"><span className="rfx-label">Model *</span>
                            <input className="rfx-input" placeholder={isCar ? 'Creta' : 'Activa 6G'} value={form.data.model} onChange={(e) => form.setData('model', e.target.value)} required />{err('model')}</label>
                        <label className="block"><span className="rfx-label">Variant</span>
                            <input className="rfx-input" placeholder={isCar ? 'SX(O) Turbo' : 'DLX'} value={form.data.variant} onChange={(e) => form.setData('variant', e.target.value)} />{err('variant')}</label>
                        <label className="block"><span className="rfx-label">Year *</span>
                            <input type="number" min="1990" max={new Date().getFullYear()} className="rfx-input" placeholder="2021" value={form.data.year} onChange={(e) => form.setData('year', e.target.value)} required />{err('year')}</label>
                        <label className="block"><span className="rfx-label">Km driven *</span>
                            <input type="number" min="0" className="rfx-input" placeholder="18500" value={form.data.km_driven} onChange={(e) => form.setData('km_driven', e.target.value)} required />{err('km_driven')}</label>
                        <label className="block"><span className="rfx-label">Fuel *</span>
                            <select className="rfx-input" value={form.data.fuel} onChange={(e) => form.setData('fuel', e.target.value)}>
                                <option value="petrol">Petrol</option><option value="diesel">Diesel</option><option value="cng">CNG</option><option value="electric">Electric</option>
                            </select>{err('fuel')}</label>
                        <label className="block"><span className="rfx-label">Transmission</span>
                            <select className="rfx-input" value={form.data.transmission} onChange={(e) => form.setData('transmission', e.target.value)}>
                                <option value="manual">Manual</option><option value="automatic">Automatic</option><option value="na">Not applicable</option>
                            </select>{err('transmission')}</label>
                        <label className="block"><span className="rfx-label">Ownership *</span>
                            <select className="rfx-input" value={form.data.owners_count} onChange={(e) => form.setData('owners_count', e.target.value)}>
                                <option value="1">1st owner</option><option value="2">2nd owner</option><option value="3">3rd owner</option><option value="4">4 or more</option>
                            </select>{err('owners_count')}</label>
                        <label className="block"><span className="rfx-label">Insurance valid until</span>
                            <input type="date" className="rfx-input" value={form.data.insurance_valid_until} onChange={(e) => form.setData('insurance_valid_until', e.target.value)} />{err('insurance_valid_until')}</label>
                        <label className="block"><span className="rfx-label">Registration city</span>
                            <input className="rfx-input" placeholder="Pune" value={form.data.registration_city} onChange={(e) => form.setData('registration_city', e.target.value)} />{err('registration_city')}</label>
                        <label className="block"><span className="rfx-label">Registration state</span>
                            <input className="rfx-input" placeholder="Maharashtra" value={form.data.registration_state} onChange={(e) => form.setData('registration_state', e.target.value)} />{err('registration_state')}</label>
                    </div>

                    <h2 className="mt-8 text-lg font-black text-[#001233]">Price &amp; location</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block"><span className="rfx-label">Expected price (₹) *</span>
                            <input type="number" min="1" className="rfx-input" placeholder={isCar ? '850000' : '65000'} value={form.data.expected_price} onChange={(e) => form.setData('expected_price', e.target.value)} required />{err('expected_price')}</label>
                        <label className="block"><span className="rfx-label">City *</span>
                            <input className="rfx-input" placeholder="Pune" value={form.data.city} onChange={(e) => form.setData('city', e.target.value)} required />{err('city')}</label>
                        <label className="block"><span className="rfx-label">Area</span>
                            <input className="rfx-input" placeholder="Baner" value={form.data.area} onChange={(e) => form.setData('area', e.target.value)} />{err('area')}</label>
                        <label className="block"><span className="rfx-label">Buyers can contact via</span>
                            <select className="rfx-input" value={form.data.contact_preference} onChange={(e) => form.setData('contact_preference', e.target.value)}>
                                <option value="both">Chat &amp; phone</option><option value="chat">Chat only</option><option value="phone">Phone only</option>
                            </select>{err('contact_preference')}</label>
                        <label className="flex cursor-pointer items-center gap-3 self-end rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200">
                            <input type="checkbox" className="h-5 w-5 accent-[#0047ab]" checked={form.data.negotiable} onChange={(e) => form.setData('negotiable', e.target.checked)} />
                            <span className="text-sm font-extrabold text-slate-800">Price is negotiable</span>
                        </label>
                    </div>
                    <label className="mt-4 block"><span className="rfx-label">Description</span>
                        <textarea rows={4} className="rfx-input" placeholder="Service history, condition, reason for selling, any dents or issues — honesty gets you serious buyers."
                            value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} />{err('description')}</label>

                    <h2 className="mt-8 text-lg font-black text-[#001233]">Photos</h2>
                    {editing && listing.photos && listing.photos.length > 0 && (
                        <div className="mt-3">
                            <p className="text-[13px] font-bold text-slate-500">Current photos — uploading new ones adds to these.</p>
                            <div className="mt-2 flex flex-wrap gap-2.5">
                                {listing.photos.map((p) => <img key={p.id} src={p.url} alt="" className="h-20 w-28 rounded-2xl object-cover ring-1 ring-slate-200" />)}
                            </div>
                        </div>
                    )}
                    <label className="mt-3 flex cursor-pointer flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-blue-200 bg-blue-50/50 px-4 py-8 text-center transition hover:border-[#0047ab]">
                        <ImagePlus className="h-8 w-8 text-[#0047ab]" />
                        <span className="text-sm font-extrabold text-[#001233]">Add photos of your {isCar ? 'car' : 'bike'}</span>
                        <span className="max-w-sm text-[13px] font-semibold text-slate-500">Front, back, both sides and the meter reading. Clear daylight photos get far more offers.</span>
                        <input type="file" name="photos[]" accept="image/*" multiple className="hidden"
                            onChange={(e) => {
                                const files = Array.from(e.target.files ?? []);
                                form.setData('photos', files);
                                setPreviews(files.map((f) => URL.createObjectURL(f)));
                            }} />
                    </label>
                    {previews.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2.5">
                            {previews.map((src, i) => <img key={i} src={src} alt="" className="h-20 w-28 rounded-2xl object-cover ring-2 ring-[#0047ab]" />)}
                        </div>
                    )}
                    {err('photos')}

                    <p className="mt-6 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-900 ring-1 ring-amber-200">
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                        When you publish, your listing goes for a quick approval check by the RideFlow team before it goes live (unless auto-approve is on). Save as draft if you want to finish it later.
                    </p>

                    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                        <button type="submit" disabled={form.processing} className="rfx-btn rfx-btn-primary flex-1 !py-3.5">
                            <SendHorizonal className="h-4 w-4" /> {editing ? 'Save & publish' : 'Publish listing'}
                        </button>
                        <button type="button" disabled={form.processing} onClick={() => submit('draft')} className="rfx-btn rfx-btn-outline flex-1 !py-3.5">
                            <Save className="h-4 w-4" /> Save as draft
                        </button>
                    </div>
                    {form.progress && <p className="mt-3 text-center text-sm font-bold text-[#0047ab]">Uploading photos… {form.progress.percentage}%</p>}
                </form>
            </div>
        </PublicLayout>
    );
}
