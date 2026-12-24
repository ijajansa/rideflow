import { Head, Link, useForm } from '@inertiajs/react';
import { Camera, CheckCircle2, Flag, Gauge, MapPin, PlayCircle, RotateCcw } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Badge, ComplianceIcons, Field } from '@/components/rideflow-ui';
import { ANGLES, PhotoGrid } from '@/components/trip-ui';
import PanelLayout from '@/layouts/panel-layout';
import PublicLayout from '@/layouts/public-layout';
import { titleCase } from '@/lib/format';
import type { Booking, TripPhoto } from '@/types';
import { CustomerTabs, fmtDT } from '../customer/shared';

const ANGLE_HINT: Record<string, string> = {
    front: 'Headlamp, front tyre & number plate',
    back: 'Tail lamp, rear tyre & number plate',
    left: 'Full left side of the bike',
    right: 'Full right side of the bike',
};

export default function TripCapture({ booking: b, phase, audience, isAdmin, photos }: {
    booking: Booking; phase: 'start' | 'end'; audience: 'customer' | 'panel'; isAdmin: boolean; photos: TripPhoto[];
}) {
    const base = audience === 'customer' ? `/my/bookings/${b.id}` : `${isAdmin ? '/admin' : '/panel'}/bookings/${b.id}`;
    const form = useForm<{ odometer: string; fuel: string; notes: string; photos: Record<string, File | null> }>({
        odometer: phase === 'end' && b.start_odometer ? String(b.start_odometer) : String(b.bike?.odometer ?? ''),
        fuel: 'Full', notes: '', photos: { front: null, back: null, left: null, right: null },
    });
    const [previews, setPreviews] = useState<Record<string, string>>({});
    const inputs = useRef<Record<string, HTMLInputElement | null>>({});
    const chosen = ANGLES.filter((a) => form.data.photos[a]).length;

    const pick = (angle: string, file: File | null) => {
        form.setData('photos', { ...form.data.photos, [angle]: file });
        setPreviews((p) => ({ ...p, [angle]: file ? URL.createObjectURL(file) : '' }));
    };
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(`${base}/trip/${phase}`, { forceFormData: true, preserveScroll: true });
    };

    const content = (
        <div className={audience === 'customer' ? 'mx-auto max-w-[1080px] px-4 pb-6 pt-8 sm:px-7' : ''}>
            {audience === 'customer' && <CustomerTabs active="/my/bookings" />}
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-3xl font-black tracking-tight">
                        {phase === 'start' ? <PlayCircle className="h-8 w-8 text-[#0047ab]" /> : <Flag className="h-8 w-8 text-[#0047ab]" />}
                        {phase === 'start' ? 'Start your trip' : 'End trip & return bike'}
                    </h1>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                        {b.bike?.name} · {b.bike?.registration_number} · Booking {b.booking_code}
                        {b.customer && audience === 'panel' ? ` · ${b.customer.name}` : ''}
                    </p>
                </div>
                <span className="flex gap-1.5"><Badge value={b.status} /></span>
            </div>

            <section className="rf-card mt-6 overflow-hidden">
                <img src={b.bike?.image_url} alt={b.bike?.name} className="aspect-[16/6] w-full object-cover" />
                <div className="flex flex-wrap items-center justify-between gap-2 p-5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-500">
                        <MapPin className="h-4 w-4 text-blue-600" /> {b.store?.name} · {b.store?.city}
                    </p>
                    <ComplianceIcons compliance={b.bike?.compliance} />
                    <p className="text-sm font-bold">{fmtDT(b.starts_at)} → {fmtDT(b.ends_at)}</p>
                </div>
            </section>

            {phase === 'end' && <div className="rf-card mt-5 p-5"><PhotoGrid photos={photos} phase="start" />
                <p className="mt-3 text-sm font-semibold text-slate-500">Take the same 4 angles now — the store compares start vs end for the condition check. Extra hours beyond the return time (after grace) are adjusted from your deposit.</p></div>}

            <form onSubmit={submit} className="rf-card mt-5 p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-black"><Camera className="h-5 w-5 text-[#0047ab]" />
                    4 bike photos <span className="text-sm font-bold text-slate-400">({chosen}/4 added)</span></h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">Front, back, left and right — all 4 are required. Tap a tile to use your camera.</p>
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {ANGLES.map((angle) => (
                        <div key={angle}>
                            <button type="button" onClick={() => inputs.current[angle]?.click()}
                                className={`relative block w-full overflow-hidden rounded-2xl text-left ring-2 transition ${previews[angle] ? 'ring-emerald-400' : 'ring-dashed ring-blue-200 hover:ring-blue-500'}`}>
                                {previews[angle]
                                    ? <img src={previews[angle]} alt={angle} className="aspect-[4/3] w-full object-cover" />
                                    : <span className="grid aspect-[4/3] w-full place-items-center bg-blue-50">
                                        <span className="text-center"><Camera className="mx-auto h-8 w-8 text-[#0047ab]" />
                                        <span className="mt-1 block px-2 text-[11px] font-bold text-slate-500">{ANGLE_HINT[angle]}</span></span>
                                      </span>}
                                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#001233]/80 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white">
                                    {titleCase(angle)} {previews[angle] ? <span className="flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Added</span> : <span className="text-blue-300">Tap to add</span>}
                                </span>
                            </button>
                            {previews[angle] && (
                                <button type="button" onClick={() => inputs.current[angle]?.click()}
                                    className="mt-1.5 flex items-center gap-1 text-xs font-bold text-blue-700"><RotateCcw className="h-3 w-3" /> Replace photo</button>
                            )}
                            <input ref={(el) => { inputs.current[angle] = el; }} type="file" accept="image/*" capture="environment" className="hidden"
                                onChange={(e) => pick(angle, e.target.files?.[0] ?? null)} />
                            {(form.errors as any)[`photos.${angle}`] && <p className="rf-error">{(form.errors as any)[`photos.${angle}`]}</p>}
                        </div>
                    ))}
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <Field label={phase === 'start' ? 'Odometer at start (km)' : 'Odometer at return (km)'} error={form.errors.odometer}>
                        <span className="relative block"><Gauge className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input type="number" min={0} inputMode="numeric" value={form.data.odometer}
                            onChange={(e) => form.setData('odometer', e.target.value)} className="rf-input !pl-9" required /></span>
                        {phase === 'end' && b.start_odometer != null && <span className="mt-1 block text-xs font-semibold text-slate-400">Start reading was {b.start_odometer.toLocaleString('en-IN')} km</span>}
                    </Field>
                    <Field label="Fuel level" error={form.errors.fuel}>
                        <select value={form.data.fuel} onChange={(e) => form.setData('fuel', e.target.value)} className="rf-input">
                            {['Full', '3/4', '1/2', '1/4', 'Reserve'].map((f) => <option key={f}>{f}</option>)}
                        </select>
                    </Field>
                    <Field label="Notes (optional)" error={form.errors.notes}>
                        <input value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)}
                            placeholder={phase === 'start' ? 'e.g. small scratch on tank' : 'e.g. returned with helmet'} className="rf-input" />
                    </Field>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                    <button disabled={form.processing || chosen < 4} className="rf-btn rf-btn-han flex-1 sm:flex-none sm:px-8">
                        {phase === 'start' ? <><PlayCircle className="h-4 w-4" /> Confirm & start trip</> : <><Flag className="h-4 w-4" /> Confirm return</>}
                    </button>
                    <Link href={base} className="rf-btn rf-btn-ghost">Back to booking</Link>
                </div>
                {chosen < 4 && <p className="mt-2 text-xs font-bold text-amber-600">Add all 4 photos to continue ({4 - chosen} remaining).</p>}
            </form>
        </div>
    );
    const wrap = (node: ReactNode) => audience === 'customer'
        ? <PublicLayout>{node}</PublicLayout> : <PanelLayout>{node}</PanelLayout>;
    return wrap(<><Head title={phase === 'start' ? 'Start trip' : 'End trip'} />{content}</>);
}
