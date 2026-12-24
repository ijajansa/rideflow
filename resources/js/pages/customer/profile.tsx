import { Head, Link, router, useForm, usePage } from '@inertiajs/react';

import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, CustomerDocument, Paginator, SharedProps } from '@/types';

import { CustomerHead, CustomerTabs, fmtDT } from './shared';

export default function Profile({ documents, hasDocuments }: { documents: CustomerDocument[]; hasDocuments: boolean }) {
    const { auth } = usePage<SharedProps>().props;
    const u: any = auth.user;
    const form = useForm({ name: u.name, phone: u.phone ?? '', address: u.address ?? '', city: u.city ?? '', pincode: u.pincode ?? '' });
    return (
        <PublicLayout>
            <Head title="My profile" />
            <div className="rfx-wrap max-w-[920px] pb-6 pt-8">
                <CustomerHead title="My profile" subtitle={`${u.email} · Documents ${hasDocuments ? 'complete' : 'pending'}`} />
                <CustomerTabs active="/my/profile" />
                <form onSubmit={(e) => { e.preventDefault(); form.put('/my/profile'); }} className="rfx-card p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Full name" error={form.errors.name}><input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rfx-input" /></Field>
                        <Field label="Phone" error={form.errors.phone}><input value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} className="rfx-input" /></Field>
                        <Field label="Address" error={form.errors.address} className="sm:col-span-2"><input value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} className="rfx-input" /></Field>
                        <Field label="City" error={form.errors.city}><input value={form.data.city} onChange={(e) => form.setData('city', e.target.value)} className="rfx-input" /></Field>
                        <Field label="PIN code" error={form.errors.pincode}><input value={form.data.pincode} onChange={(e) => form.setData('pincode', e.target.value)} className="rfx-input" /></Field>
                    </div>
                    <button disabled={form.processing} className="rf-btn rf-btn-han mt-5">Save profile</button>
                </form>
            </div>
        </PublicLayout>
    );
}
