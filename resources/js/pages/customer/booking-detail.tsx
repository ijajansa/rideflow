import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Bell, CalendarCheck, KeyRound as KeyRoundIcon, CalendarClock, CheckCircle2, ExternalLink, Gauge, LocateFixed, Power, FileCheck2, Flag, Home, MapPin, PlayCircle, Printer, Store as StoreIcon, Truck, Upload, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, CarSpecs, ComplianceIcons, Empty, Field, Pagination, VehicleBadge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, BookingSuccess, CustomerDocument, OverduePreview, Paginator, Settlement, SharedProps } from '@/types';
import { ExtensionList, OverdueBanner, PhotoGrid, SettlementBreakup, TripTimeline } from '@/components/trip-ui';

import { GpsMap } from '@/components/gps-map';
import { CustomerTabs, fmtDT } from './shared';

export default function BookingDetail({ booking: b, documents, hasDocuments, settlement, overduePreview, documentsVerified }: { booking: Booking; documents: CustomerDocument[]; hasDocuments: boolean; settlement: Settlement; overduePreview?: OverduePreview | null; documentsVerified: boolean }) {
    const { settings } = usePage<SharedProps>().props;
    const isCar = b.vehicle_type === 'car';
    const cancellable = ['pending', 'confirmed'].includes(b.status) && new Date(b.starts_at).getTime() > Date.now();
    const extForm = useForm({ new_ends_at: '', reason: '' });
    const [showExt, setShowExt] = useState(false);
    const minExt = new Date(new Date(b.ends_at).getTime() + 3600_000).toISOString().slice(0, 16);
    return (
        <PublicLayout>
            <Head title={`Booking ${b.booking_code}`} />
            <BookingSuccessPopup bookingId={b.id} />
            <div className="rfx-wrap max-w-[1120px] pb-6 pt-8">
                <CustomerTabs active="/my/bookings" />
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><h1 className="text-3xl font-black tracking-tight">{b.bike?.name}</h1>
                    <p className="mt-1 text-sm font-semibold text-slate-500">Booking {b.booking_code} · {b.source === 'walk_in' ? 'Walk-in' : 'Online'}</p></div>
                    <span className="flex flex-wrap gap-1.5"><VehicleBadge type={b.vehicle_type} />{isCar && <Badge value={b.driver_option} />}<Badge value={b.status} /><Badge value={b.payment_status} /></span>
                </div>
                <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
                    <div className="space-y-5">
                        <section className="rfx-card overflow-hidden">
                            <img src={b.bike?.image_url} alt={b.bike?.name} className="aspect-[16/8] w-full object-cover" />
                            <div className="p-5 sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-500"><MapPin className="h-4 w-4 text-blue-600" /> {b.store?.name} · {b.store?.city} · {b.bike?.registration_number}</p>
                                    <ComplianceIcons compliance={b.bike?.compliance} />
                                </div>
                                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                                    <div><dt className="font-extrabold uppercase tracking-wider text-slate-400 text-[11px]">Pickup</dt><dd className="mt-0.5 font-bold">{fmtDT(b.starts_at)}</dd></div>
                                    <div><dt className="font-extrabold uppercase tracking-wider text-slate-400 text-[11px]">Return</dt><dd className="mt-0.5 font-bold">{fmtDT(b.ends_at)}</dd></div>
                                    <div><dt className="font-extrabold uppercase tracking-wider text-slate-400 text-[11px]">Handover</dt>
                                        <dd className="mt-0.5 flex items-center gap-1.5 font-bold">{b.delivery_type === 'delivery' ? <><Home className="h-4 w-4 text-blue-600" /> Delivery to {b.delivery_address} {b.delivery_pincode}</> : <><StoreIcon className="h-4 w-4 text-blue-600" /> Self pickup from store</>}</dd></div>
                                    <div><dt className="font-extrabold uppercase tracking-wider text-slate-400 text-[11px]">Documents</dt>
                                        <dd className="mt-0.5 font-bold">{documentsVerified ? 'Aadhaar + licence verified' : hasDocuments ? 'Uploaded — verification pending' : <Link href="/my/documents" className="text-amber-600 underline">Upload Aadhaar + licence</Link>}</dd></div>
                                    {isCar && <div><dt className="font-extrabold uppercase tracking-wider text-slate-400 text-[11px]">Driver & km</dt>
                                        <dd className="mt-0.5 font-bold">{b.driver_option === 'with_driver' ? `With driver · ${inr(b.driver_charge)}` : 'Self-drive'}{b.included_km ? ` · ${b.included_km} km included (${b.km_per_day} km/day, extra ${inr(b.extra_km_charge)}/km)` : ''}</dd></div>}
                                </dl>
                                {isCar && b.bike && <CarSpecs bike={b.bike} className="mt-3" />}
                                {b.status === 'cancelled' && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">Cancelled{b.cancelled_at ? ` on ${fmtDT(b.cancelled_at)}` : ''} · cancellation charge {inr(b.cancellation_charge)} · refund {inr(b.refund_amount)}</p>}
                            </div>
                        </section>
                        {b.status === 'on_trip' && <LiveLocationCard bookingId={b.id} bikeName={b.bike?.name ?? 'Your vehicle'} />}
                        {b.delivery_type === 'delivery' && (
                            <section className="rfx-card p-5 sm:p-6">
                                <h2 className="flex items-center gap-2 text-lg font-black"><Truck className="h-5 w-5 text-blue-700" /> Delivery tracking</h2>
                                <div className="mt-4 space-y-3">
                                    {(b.delivery_tasks ?? []).map((task) => (
                                        <div key={task.id} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <b className="text-slate-900">{task.kind === 'delivery' ? `${isCar ? 'Car' : 'Bike'} delivery to you` : 'Return pickup from you'}</b>
                                                <Badge value={task.status} />
                                            </div>
                                            <p className="mt-1 text-sm font-semibold text-slate-600">{task.status_label} · {fmtDT(task.scheduled_at)}</p>
                                            <p className="text-sm font-semibold text-slate-500">{task.address} {task.pincode}</p>
                                            {task.assigned_name && <p className="text-sm font-semibold text-slate-500">Staff: {task.assigned_name}</p>}
                                            {Number(task.charge) > 0 && <p className="text-sm font-semibold text-slate-500">Delivery charge {inr(task.charge)} — {task.charge_collected ? 'collected' : 'to collect'}</p>}
                                            <div className="mt-3 flex items-center gap-1.5">
                                                {['Scheduled', 'On the way', task.kind === 'delivery' ? 'Delivered' : 'Collected'].map((step, i) => {
                                                    const done = task.status === 'delivered' || task.status === 'collected' ? true : task.status === 'out_for_delivery' ? i <= 1 : i === 0;
                                                    return <span key={step} className="flex flex-1 items-center gap-1.5">
                                                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-black ${done ? 'bg-[#0047ab] text-white' : 'bg-slate-200 text-slate-500'}`}>{done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}</span>
                                                        <span className={`text-xs font-bold ${done ? 'text-[#00285e]' : 'text-slate-400'}`}>{step}</span>
                                                        {i < 2 && <span className={`h-0.5 flex-1 rounded ${done ? 'bg-[#0047ab]' : 'bg-slate-200'}`} />}
                                                    </span>;
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                    {(b.delivery_tasks ?? []).length === 0 && <p className="text-sm font-semibold text-slate-500">Delivery will be scheduled once the store confirms your booking.</p>}
                                </div>
                            </section>
                        )}
                        <section className="rfx-card p-5 sm:p-6">
                            <h2 className="text-lg font-black">Your trip</h2>
                            <div className="mt-3"><TripTimeline b={b} /></div>
                            <div className="mt-4 space-y-3">
                                <OverdueBanner b={b} preview={overduePreview} />
                                {b.status === 'pending' && (
                                    <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
                                        <p className="font-black text-amber-900">{documentsVerified ? 'Awaiting store confirmation' : 'Awaiting document verification'}</p>
                                        <p className="mt-0.5 text-sm font-semibold text-amber-800">
                                            {documentsVerified
                                                ? 'Your documents are verified. The store will confirm your booking shortly — Start Trip will appear here after confirmation.'
                                                : 'The store is verifying your Aadhaar card and driving licence. Once verified, they will confirm your booking and Start Trip will appear here.'}
                                        </p>
                                        {documents.some((d) => d.status === 'rejected') && (
                                            <p className="mt-2 text-sm font-bold text-red-700">
                                                {documents.filter((d) => d.status === 'rejected').map((d) => `${d.type === 'aadhaar' ? 'Aadhaar' : 'Licence'} rejected: ${d.rejection_reason ?? 'please re-upload'}`).join(' · ')}
                                                {' '}<Link href="/my/documents" className="underline">Re-upload documents</Link>
                                            </p>
                                        )}
                                    </div>
                                )}
                                {b.status === 'confirmed' && (
                                    <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
                                        <p className="font-black text-[#00285e]">Ready to {isCar ? 'drive' : 'ride'}?</p>
                                        <p className="mt-0.5 text-sm font-semibold text-slate-600">At pickup, add 4 {isCar ? 'car' : 'bike'} photos (front, back, left, right) and the odometer reading to start your trip.{isCar && b.driver_option === 'with_driver' ? ' Your driver will be assigned by the store.' : ''}</p>
                                        <Link href={`/my/bookings/${b.id}/trip/start`} className="rf-btn rf-btn-han mt-3"><PlayCircle className="h-4 w-4" /> Start trip</Link>
                                    </div>
                                )}
                                {b.status === 'on_trip' && (
                                    <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
                                        <p className="font-black text-[#00285e]">Trip in progress{b.trip_started_at ? ` since ${fmtDT(b.trip_started_at)}` : ''}</p>
                                        <p className="mt-0.5 text-sm font-semibold text-slate-600">Return by {fmtDT(b.ends_at)}. Need more time? Request an extension — the store confirms and the extra rent is priced at the best hourly/daily/weekly mix.</p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <Link href={`/my/bookings/${b.id}/trip/end`} className="rfx-btn rfx-btn-primary"><Flag className="h-4 w-4" /> End trip & return</Link>
                                            <button onClick={() => setShowExt(!showExt)} className="rfx-btn rfx-btn-outline"><CalendarClock className="h-4 w-4" /> Request extension</button>
                                        </div>
                                        {showExt && (
                                            <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); extForm.post(`/my/bookings/${b.id}/extension`, { preserveScroll: true, onSuccess: () => setShowExt(false) }); }}>
                                                <Field label="New return date & time" error={extForm.errors.new_ends_at}>
                                                    <input type="datetime-local" min={minExt} required value={extForm.data.new_ends_at} onChange={(e) => extForm.setData('new_ends_at', e.target.value)} className="rfx-input" />
                                                </Field>
                                                <Field label="Reason (optional)" error={extForm.errors.reason}>
                                                    <input value={extForm.data.reason} onChange={(e) => extForm.setData('reason', e.target.value)} placeholder="e.g. one more day in Lonavala" className="rfx-input" />
                                                </Field>
                                                <button disabled={extForm.processing} className="rfx-btn bg-[#001233] text-white hover:bg-[#0047ab] self-end">Send request</button>
                                            </form>
                                        )}
                                    </div>
                                )}
                                {b.status === 'returned' && (
                                    <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm font-bold text-violet-800">{isCar ? 'Car' : 'Bike'} returned{b.trip_ended_at ? ` on ${fmtDT(b.trip_ended_at)}` : ''}. The store is checking the condition — your deposit settlement will appear here.</p>
                                )}
                                <PhotoGrid photos={b.trip_photos} phase="start" />
                                <PhotoGrid photos={b.trip_photos} phase="end" />
                                {(b.start_odometer != null || b.end_odometer != null) && (
                                    <p className="text-sm font-semibold text-slate-600">Odometer: {b.start_odometer?.toLocaleString('en-IN') ?? '—'} km → {b.end_odometer?.toLocaleString('en-IN') ?? '—'} km
                                        {b.start_odometer != null && b.end_odometer != null ? ` · ${(b.end_odometer - b.start_odometer).toLocaleString('en-IN')} km ${isCar ? 'driven' : 'ridden'}` : ''}
                                        {b.start_fuel ? ` · Fuel ${b.start_fuel}` : ''}{b.end_fuel ? ` → ${b.end_fuel}` : ''}</p>
                                )}
                                <ExtensionList b={b} />
                            </div>
                        </section>
                        {['returned', 'settled', 'completed'].includes(b.status) && (
                            <section className="rfx-card p-5 sm:p-6">
                                <h2 className="text-lg font-black">Deposit settlement</h2>
                                {(b.damage_items ?? []).length > 0 && (
                                    <ul className="mt-3 space-y-1.5 text-sm font-semibold text-slate-600">
                                        {(b.damage_items ?? []).map((d) => (
                                            <li key={d.id} className="flex justify-between rounded-lg bg-red-50 px-3 py-2"><span>{d.description}{d.angle ? ` (${d.angle})` : ''}{d.is_accident ? ' · accident' : ''}</span><span className="font-black text-red-700">{inr(d.amount)}</span></li>
                                        ))}
                                    </ul>
                                )}
                                <div className="mt-4"><SettlementBreakup b={b} settlement={settlement} /></div>
                                <Link href={`/bookings/${b.id}/settlement`} className="rfx-btn rfx-btn-outline mt-4 w-full"><Printer className="h-4 w-4" /> Print settlement receipt</Link>
                            </section>
                        )}
                    </div>
                    <aside className="rfx-card h-fit p-6">
                        <h2 className="text-lg font-black">Price breakup</h2>
                        <dl className="mt-4 space-y-2.5 text-sm">
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Rent ({b.price_breakdown})</dt><dd className="font-black">{inr(b.rent_amount)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Delivery</dt><dd className="font-bold">{Number(b.delivery_charge) ? inr(b.delivery_charge) : 'Free'}</dd></div>
                            {Number(b.driver_charge) > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver</dt><dd className="font-bold">{inr(b.driver_charge)}</dd></div>}
                            {b.included_km ? <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Included km</dt><dd className="font-extrabold text-[#0047ab]">{b.included_km} km · extra {inr(b.extra_km_charge)}/km</dd></div> : null}
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-bold">{inr(b.deposit_amount)}</dd></div>
                            <div className="flex justify-between border-t border-slate-100 pt-3 text-base"><dt className="font-black">Total</dt><dd className="font-black text-[#0047ab]">{inr(b.total_amount)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Paid</dt><dd className="font-bold text-emerald-600">{inr(b.amount_paid)}</dd></div>
                            {b.payment_reference && <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Payment ref</dt><dd className="font-bold">{b.payment_reference}</dd></div>}
                        </dl>
                        <Link href={`/bookings/${b.id}/receipt`} className="rfx-btn rfx-btn-outline mt-5 w-full"><Printer className="h-4 w-4" /> Print receipt</Link>
                        {cancellable && (
                            <button onClick={() => { if (confirm(`Cancel this booking? Free cancellation until ${settings.cancel_free_hours} hours before pickup, after that ${settings.cancel_charge_percent}% of rent is charged.`)) router.post(`/my/bookings/${b.id}/cancel`); }}
                                className="rfx-btn mt-2.5 w-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"><XCircle className="h-4 w-4" /> Cancel booking</button>
                        )}
                    </aside>
                </div>
            </div>
        </PublicLayout>
    );
}


/** Customer view of their own bike's live GPS location during an active trip (no controls). */
function LiveLocationCard({ bookingId, bikeName }: { bookingId: number; bikeName: string }) {
    const [data, setData] = useState<any>(null);
    useEffect(() => {
        let alive = true;
        const load = () => fetch(`/my/bookings/${bookingId}/location`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json()).then((d) => { if (alive) setData(d); }).catch(() => {});
        load();
        const t = setInterval(load, 20000);
        return () => { alive = false; clearInterval(t); };
    }, [bookingId]);
    if (!data || !data.visible) return null;
    const loc = data.location;
    return (
        <section className="rfx-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 sm:px-6">
                <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
                    <span className="rfx-live-dot grid h-8 w-8 place-items-center rounded-full bg-blue-50 text-[#0047ab]"><LocateFixed className="h-4 w-4" /></span>
                    Your vehicle, live
                </h2>
                {data.simulated && <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">Demo GPS simulation</span>}
            </div>
            <div className="p-5 sm:p-6">
                {loc ? (
                    <>
                        <GpsMap height={300}
                            markers={[{ id: 1, label: bikeName, sub: `${Math.round(loc.speed_kmh)} km/h · ${loc.last_seen}`, lat: loc.latitude, lng: loc.longitude, state: 'on_trip' }]}
                            trail={(data.trail ?? []).map((t: any) => ({ latitude: Number(t.latitude), longitude: Number(t.longitude) }))}
                            selectedId={1} />
                        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-bold text-slate-600">
                            <span className="flex items-center gap-1.5"><Gauge className="h-4 w-4 text-[#0047ab]" /> {Math.round(loc.speed_kmh)} km/h</span>
                            <span className="flex items-center gap-1.5"><Power className={`h-4 w-4 ${loc.ignition ? 'text-emerald-500' : 'text-slate-400'}`} /> Ignition {loc.ignition ? 'on' : 'off'}</span>
                            <span>Last seen {loc.last_seen}</span>
                            <a href={loc.map_url} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1.5 font-extrabold text-[#0047ab] hover:underline">
                                Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        </div>
                    </>
                ) : (
                    <p className="text-sm font-semibold text-slate-500">Waiting for the first GPS update from your vehicle…</p>
                )}
            </div>
        </section>
    );
}

/** Success popup right after checkout: booking code + pending-verification next steps. */
function BookingSuccessPopup({ bookingId }: { bookingId: number }) {
    const { bookingSuccess } = usePage<SharedProps>().props;
    const [open, setOpen] = useState(true);
    const success: BookingSuccess | null | undefined = bookingSuccess;
    if (!open || !success || success.booking_id !== bookingId) return null;
    const steps = [
        [FileCheck2, success.documents_verified ? 'Documents already verified' : 'Document verification',
            success.documents_verified
                ? 'Your Aadhaar + driving licence are verified — the store can confirm straight away.'
                : 'The store verifies your Aadhaar + driving licence first. Keep the originals handy at pickup.'],
        [CalendarCheck, 'Store confirmation',
            'Your booking stays pending until the store confirms it. We will notify you the moment it is confirmed.'],
        [success.delivery_type === 'delivery' ? Truck : KeyRoundIcon,
            success.delivery_type === 'delivery' ? 'Doorstep delivery' : success.vehicle_type === 'car' ? 'Pickup & drive' : 'Pickup & ride',
            success.delivery_type === 'delivery'
                ? `The ${success.vehicle_type === 'car' ? 'car' : 'bike'} will be delivered to your location at the pickup time. Track it on this page.`
                : `Start Trip appears here after confirmation — upload 4 ${success.vehicle_type === 'car' ? 'car' : 'bike'} photos at handover${success.driver_option === 'with_driver' ? '; your driver will be assigned by the store' : ''}.`],
    ] as const;
    return (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#001233]/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Booking successful">
            <div className="w-full max-w-md overflow-hidden rounded-[24px] bg-white shadow-[0_40px_90px_-24px_rgba(0,18,51,.8)]">
                <div className="rf-han-gradient relative px-6 pb-6 pt-7 text-center text-white">
                    <button onClick={() => setOpen(false)} aria-label="Close"
                        className="absolute right-4 top-4 rounded-lg p-1.5 text-blue-200 transition hover:bg-white/15 hover:text-white">
                        <XCircle className="h-5 w-5" />
                    </button>
                    <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-400/20 ring-2 ring-emerald-300/60">
                        <CheckCircle2 className="h-9 w-9 text-emerald-300" />
                    </span>
                    <h2 className="mt-3 text-2xl font-black tracking-tight">Booking received!</h2>
                    <p className="mt-1 text-sm font-bold text-blue-200">Pending verification — not confirmed yet</p>
                    <p className="mx-auto mt-4 inline-block rounded-xl bg-white/12 px-4 py-2 font-mono text-lg font-black tracking-widest ring-1 ring-white/25">
                        {success.booking_code}
                    </p>
                </div>
                <div className="px-6 py-5">
                    <p className="text-center text-sm font-semibold text-slate-600">
                        <b className="text-slate-900">{success.bike}</b> · {success.store}, {success.city}<br />
                        {fmtDT(success.starts_at)} → {fmtDT(success.ends_at)} · Total {inr(success.total)}
                        {success.vehicle_type === 'car' && <><br />{success.driver_option === 'with_driver' ? `With driver (${inr(success.driver_charge)})` : 'Self-drive'}{success.included_km ? ` · ${success.included_km} km included` : ''}</>}
                    </p>
                    <ol className="mt-5 space-y-3.5">
                        {steps.map(([Icon, title, text], i) => (
                            <li key={title} className="flex gap-3">
                                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0047ab] ring-1 ring-blue-100">
                                    <Icon className="h-5 w-5" />
                                    <span className="absolute -right-1.5 -top-1.5 grid h-4.5 w-4.5 place-items-center rounded-full bg-[#0047ab] text-[10px] font-black text-white">{i + 1}</span>
                                </span>
                                <span>
                                    <b className="block text-sm text-slate-900">{title}</b>
                                    <span className="text-[13px] leading-relaxed text-slate-500">{text}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                    <div className="mt-6 flex gap-2.5">
                        <button onClick={() => setOpen(false)} className="rfx-btn rfx-btn-primary flex-1 !py-3">View my booking</button>
                        <Link href="/my/bookings" className="rfx-btn rfx-btn-outline flex-1 !py-3">All bookings</Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
