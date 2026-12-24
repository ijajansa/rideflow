import { Head, Link, router, useForm, usePage } from '@inertiajs/react';

import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, Pagination, VehicleBadge } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, CustomerDocument, Paginator, SharedProps } from '@/types';

import { CustomerHead, CustomerTabs, fmtDT } from './shared';

export default function Bookings({ bookings, tab, counts, vehicle = 'all' }: { bookings: Paginator<Booking>; tab: string; counts: Record<string, number>; vehicle?: string }) {
    return (
        <PublicLayout>
            <Head title="My bookings" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My bookings" subtitle="Bikes and cars together, newest booking first — status, trip photos, deposit settlement and live location." />
                <CustomerTabs active="/my/bookings" />
                <div className="mb-5 flex flex-wrap gap-2">
                    {[['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']].map(([k, label]) => (
                        <button key={k} onClick={() => router.get('/my/bookings', { tab: k, vehicle: vehicle === 'all' ? undefined : vehicle }, { preserveScroll: true })}
                            className={`rfx-chip ${tab === k ? 'bg-[#0047ab] text-white shadow-[0_10px_24px_-10px_rgba(0,71,171,.8)]' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                            {label} · {counts[k] ?? 0}
                        </button>
                    ))}
                    <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                    {[['all', 'All vehicles'], ['bike', 'Bikes'], ['car', 'Cars']].map(([k, label]) => (
                        <button key={k} onClick={() => router.get('/my/bookings', { tab, vehicle: k === 'all' ? undefined : k }, { preserveScroll: true })}
                            className={`rfx-chip ${vehicle === k ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                            {label}
                        </button>
                    ))}
                </div>
                {bookings.data.length === 0 ? (
                    <div className="rfx-card"><Empty text="No bookings here yet." />
                        <p className="flex justify-center gap-2 pb-8"><Link href="/?vehicle=car#bikes" className="rfx-btn rfx-btn-primary">Browse cars</Link><Link href="/?vehicle=bike#bikes" className="rfx-btn rfx-btn-outline">Browse bikes</Link></p></div>
                ) : (
                    <div className="space-y-4">
                        {bookings.data.map((b) => (
                            <article key={b.id} className="rfx-card rfx-card-hover overflow-hidden sm:flex">
                                <Link href={`/my/bookings/${b.id}`} className="relative block shrink-0 sm:w-60"><img src={b.bike?.image_url} alt={b.bike?.name} className="aspect-[16/9] h-full w-full object-cover sm:aspect-auto" /></Link>
                                <div className="flex-1 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <Link href={`/my/bookings/${b.id}`} className="text-lg font-black hover:text-blue-700">{b.bike?.name}</Link>
                                            <p className="text-[13px] font-semibold text-slate-500">{b.booking_code} · {b.store?.name}, {b.store?.city} · booked {fmtDT(b.created_at)}</p>
                                        </div>
                                        <span className="flex flex-wrap gap-1.5"><VehicleBadge type={b.vehicle_type ?? b.bike?.vehicle_type} /><Badge value={b.status} /><Badge value={b.payment_status} /></span>
                                    </div>
                                    <p className="mt-2 text-sm font-semibold text-slate-600">{fmtDT(b.starts_at)} → {fmtDT(b.ends_at)} · {b.price_breakdown}
                                        {b.vehicle_type === 'car' && <> · {b.driver_option === 'with_driver' ? `With driver (${inr(b.driver_charge)})` : 'Self-drive'}{b.included_km ? ` · ${b.included_km} km included` : ''}</>}
                                    </p>
                                    {b.is_overdue && <p className="mt-2 text-sm font-extrabold text-red-600">Overdue — please return the {b.vehicle_type === 'car' ? 'car' : 'bike'}. Extra hours are adjusted from your deposit.</p>}
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                        <ComplianceIcons compliance={b.bike?.compliance} size="sm" />
                                        <p className="flex items-center gap-3 text-sm"><span><span className="font-semibold text-slate-500">{b.delivery_type === 'delivery' ? 'Delivery' : 'Self pickup'} · Total </span><span className="font-black text-[#0047ab]">{inr(b.total_amount)}</span></span>
                                        {b.status === 'confirmed' && <Link href={`/my/bookings/${b.id}/trip/start`} className="rfx-btn rfx-btn-primary !px-4 !py-2">Start trip</Link>}
                                        {b.status === 'on_trip' && <Link href={`/my/bookings/${b.id}/trip/end`} className="rfx-btn rfx-btn-primary !px-4 !py-2">End trip</Link>}</p>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={bookings} label="bookings" /></div>
            </div>
        </PublicLayout>
    );
}
