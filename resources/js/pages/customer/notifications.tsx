import { Head, Link, router, useForm, usePage } from '@inertiajs/react';

import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, CustomerDocument, Paginator, SharedProps } from '@/types';

import { CustomerHead, CustomerTabs, fmtDT } from './shared';

export default function Notifications({ notifications }: { notifications: Paginator<any> }) {
    return (
        <PublicLayout>
            <Head title="Notifications" />
            <div className="rfx-wrap max-w-[920px] pb-6 pt-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <CustomerHead title="Notifications" subtitle="Booking confirmations, document updates and pickup reminders." />
                    <button onClick={() => router.post('/my/notifications/read')} className="rfx-btn rfx-btn-outline mt-8">Mark all read</button>
                </div>
                <CustomerTabs active="/my/notifications" />
                {notifications.data.length === 0 ? <div className="rfx-card"><Empty text="No notifications yet." /></div> : (
                    <div className="space-y-3">
                        {notifications.data.map((n: any) => (
                            <Link key={n.id} href={n.data?.url ?? (n.data?.booking_id ? `/my/bookings/${n.data.booking_id}` : '#')}
                                className={`rf-card block p-5 ${n.read_at ? 'opacity-70' : '!border-blue-300'}`}>
                                <p className="font-black">{n.data?.title}{n.data?.booking_code ? ` · ${n.data.booking_code}` : ''}</p>
                                <p className="mt-0.5 text-sm font-semibold text-slate-500">{n.data?.body ?? `${n.data?.bike ?? ''} · pickup ${n.data?.starts_at ? fmtDT(n.data.starts_at) : ''}`}</p>
                            </Link>
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={notifications} label="notifications" /></div>
            </div>
        </PublicLayout>
    );
}
