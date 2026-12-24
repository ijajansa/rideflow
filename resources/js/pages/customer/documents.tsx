import { Upload } from 'lucide-react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';

import { useState } from 'react';
import { Badge, ComplianceIcons, Empty, Field, Pagination } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Booking, CustomerDocument, Paginator, SharedProps } from '@/types';

import { CustomerHead, CustomerTabs, fmtDT } from './shared';

export default function Documents({ documents, hasDocuments, documentsVerified, intended }: { documents: CustomerDocument[]; hasDocuments: boolean; documentsVerified?: boolean; intended?: string | null }) {
    const docFor = (t: string) => documents.find((d) => d.type === t);
    return (
        <PublicLayout>
            <Head title="My documents" />
            <div className="rfx-wrap max-w-[920px] pb-6 pt-8">
                <CustomerHead title="My documents" subtitle="Aadhaar card and driving licence are required before your first booking. Stored privately — only you, the store and RideFlow can view them." />
                <CustomerTabs active="/my/documents" />
                {documentsVerified
                    ? <p className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">Documents verified by the store — your bookings can be confirmed.</p>
                    : hasDocuments
                    ? <p className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-900">Documents uploaded — the store will verify them before confirming your booking.</p>
                    : <p className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">Upload both documents to complete a booking.</p>}
                <div className="grid gap-5 md:grid-cols-2">
                    {[['aadhaar', 'Aadhaar card', '12-digit Aadhaar number'], ['driving_licence', 'Driving licence', 'Licence number']].map(([type, label, ph]) => (
                        <DocumentCard key={type} type={type} label={label} placeholder={ph} doc={docFor(type)} intended={intended} />
                    ))}
                </div>
            </div>
        </PublicLayout>
    );
}

function DocumentCard({ type, label, placeholder, doc, intended }: { type: string; label: string; placeholder: string; doc?: CustomerDocument; intended?: string | null }) {
    const form = useForm<{ type: string; number: string; file: File | null; intended: string }>({ type, number: '', file: null, intended: intended ?? '' });
    const submit = (e: React.FormEvent) => { e.preventDefault(); form.post('/my/documents', { forceFormData: true }); };
    return (
        <form onSubmit={submit} className="rfx-card p-6">
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black">{label}</h2>
                {doc?.has_file ? <Badge value={doc.status} /> : <span className="rf-badge bg-amber-100 text-amber-800">Missing</span>}
            </div>
            {doc?.masked_number && <p className="mt-1 text-sm font-semibold text-slate-500">Number on file: {doc.masked_number}</p>}
            {doc?.status === 'rejected' && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">Rejected{doc.rejection_reason ? `: ${doc.rejection_reason}` : ''} — please re-upload a clear copy.</p>}
            {doc?.status === 'uploaded' && <p className="mt-2 text-sm font-semibold text-blue-700">Awaiting verification by the store.</p>}
            {doc?.has_file && <a href={`/documents/${doc.id}/download`} className="mt-1 inline-block text-sm font-bold text-blue-700 underline">View uploaded file</a>}
            <div className="mt-4 space-y-3">
                <Field label={`${label} number`} error={form.errors.number}>
                    <input value={form.data.number} onChange={(e) => form.setData('number', e.target.value)} className="rfx-input" placeholder={placeholder} />
                </Field>
                <Field label="Upload photo / PDF" error={form.errors.file}>
                    <input type="file" required accept="image/*,.pdf" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} className="rfx-input" />
                </Field>
                <button disabled={form.processing} className="rfx-btn rfx-btn-primary w-full"><Upload className="h-4 w-4" /> {doc?.has_file ? 'Replace document' : 'Upload document'}</button>
            </div>
        </form>
    );
}
