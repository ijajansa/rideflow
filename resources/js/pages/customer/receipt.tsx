import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Bell, CalendarCheck, FileCheck2, Home, MapPin, Printer, Store as StoreIcon, Upload, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, CustomerDocument, Paginator, SharedProps } from '@/types';

import { CustomerTabs, fmtDT } from './shared';

export default function Receipt({ booking: b }: { booking: Booking }) {
    const { settings } = usePage<SharedProps>().props;
    return (
        <PublicLayout>
            <Head title={`Receipt ${b.booking_code}`} />
            <div className="mx-auto max-w-[720px] px-4 pb-6 pt-8 sm:px-7">
                <div className="rf-card overflow-hidden">
                    <div className="rf-han-gradient p-6 text-white">
                        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-200">{settings.site_name}</p>
                        <h1 className="mt-1 text-2xl font-black">Booking receipt</h1>
                        <p className="mt-1 text-sm font-semibold text-blue-100">{b.booking_code} · {titleCase(b.status)} · {titleCase(b.payment_status)}</p>
                    </div>
                    <div className="p-6">
                        <div className="flex flex-wrap justify-between gap-2">
                            <div><p className="text-lg font-black">{b.bike?.name}</p>
                            <p className="text-sm font-semibold text-slate-500">{b.bike?.registration_number} · {b.store?.name}, {b.store?.city}</p></div>
                            <ComplianceIcons compliance={b.bike?.compliance} />
                        </div>
                        <dl className="mt-5 space-y-2.5 text-sm">
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Customer</dt><dd className="font-bold">{b.customer?.name} · {b.customer?.phone}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Pickup</dt><dd className="font-bold">{fmtDT(b.starts_at)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Return</dt><dd className="font-bold">{fmtDT(b.ends_at)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Handover</dt><dd className="font-bold">{b.delivery_type === 'delivery' ? `Delivery · ${b.delivery_address}` : 'Self pickup'}</dd></div>
                            <div className="flex justify-between border-t border-slate-100 pt-3"><dt className="font-semibold text-slate-500">Rent ({b.price_breakdown})</dt><dd className="font-black">{inr(b.rent_amount)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Delivery</dt><dd className="font-bold">{Number(b.delivery_charge) ? inr(b.delivery_charge) : 'Free'}</dd></div>
                            {Number(b.driver_charge) > 0 && <div className="flex justify-between"><dt className="font-semibold text-slate-500">Driver</dt><dd className="font-bold">{inr(b.driver_charge)}</dd></div>}
                            {b.included_km ? <div className="flex justify-between text-xs"><dt className="font-semibold text-slate-400">Included km</dt><dd className="font-extrabold text-[#0047ab]">{b.included_km} km · extra {inr(b.extra_km_charge)}/km</dd></div> : null}
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Refundable deposit</dt><dd className="font-bold">{inr(b.deposit_amount)}</dd></div>
                            <div className="flex justify-between text-base"><dt className="font-black">Total</dt><dd className="font-black text-[#0047ab]">{inr(b.total_amount)}</dd></div>
                            <div className="flex justify-between"><dt className="font-semibold text-slate-500">Paid</dt><dd className="font-bold text-emerald-600">{inr(b.amount_paid)}{b.payment_reference ? ` · ${b.payment_reference}` : ''}</dd></div>
                        </dl>
                        <p className="mt-5 text-xs font-semibold leading-relaxed text-slate-400">Deposit is refunded after trip-end inspection, minus extra hours or damage if any. Support: {settings.support_phone} · {settings.support_email}</p>
                        <button onClick={() => window.print()} className="rf-btn rf-btn-han no-print mt-5 w-full"><Printer className="h-4 w-4" /> Print / save PDF</button>
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
