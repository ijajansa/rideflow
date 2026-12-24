import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Printer, XCircle } from 'lucide-react';
import { Badge } from '@/components/rideflow-ui';
import { fmtD, fmtDT, JobItemsTable, JobTimeline } from '@/components/workshop-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { ServiceJob } from '@/types';
import { CustomerTabs } from './shared';

export default function ServiceDetail({ job, history }: { job: ServiceJob; history: ServiceJob[] }) {
    const awaiting = (job.status === 'inspection' && job.estimate_status === 'pending') || job.needs_reapproval;
    return (
        <PublicLayout>
            <Head title={`Service ${job.job_code}`} />
            <div className="rfx-wrap max-w-[1080px] pb-10 pt-8">
                <CustomerTabs active="/my/services" />
                <div className="rf-han-gradient relative overflow-hidden rounded-[24px] p-6 text-white sm:p-8">
                    <div className="rfx-dots absolute inset-0 opacity-40" />
                    <div className="relative flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="rfx-eyebrow bg-white/10 text-blue-200 ring-1 ring-white/20">{job.job_code}</p>
                            <h1 className="mt-3 text-3xl font-black tracking-tight">{job.vehicle_model ?? titleCase(job.vehicle_type)} · {job.vehicle_registration}</h1>
                            <p className="mt-1.5 text-sm font-semibold text-blue-100">
                                {job.package?.name ?? 'Issue-based service'} · {job.store?.name}, {job.store?.city} · slot {fmtDT(job.scheduled_at)}
                            </p>
                            {job.mechanic_name && <p className="text-sm font-semibold text-blue-100">Mechanic: {job.mechanic_name}</p>}
                        </div>
                        <div className="text-right">
                            <span className="flex gap-1.5"><Badge value={job.status} /><Badge value={job.payment_status} /></span>
                            <p className="mt-2 text-3xl font-black">{inr(job.grand_total)}</p>
                            <p className="text-xs font-bold text-blue-200">incl. GST · paid {inr(job.amount_paid)} · balance {inr(job.balance_due ?? 0)}</p>
                        </div>
                    </div>
                </div>

                <div className="rfx-card mt-5 p-5 sm:p-6">
                    <h2 className="font-black text-[#001233]">Job status</h2>
                    <div className="mt-4"><JobTimeline job={job} /></div>
                    {job.issue_description && <p className="mt-4 rounded-2xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900">{job.issue_description}</p>}
                </div>

                {awaiting && (
                    <div className="mt-5 rounded-[20px] border border-amber-200 bg-amber-50 p-5 sm:p-6">
                        <h2 className="flex items-center gap-2 font-black text-amber-900"><AlertTriangle className="h-5 w-5" />
                            {job.needs_reapproval ? 'Additional work needs your re-approval' : 'Your estimate is ready'}</h2>
                        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-amber-900/80">
                            Total {inr(job.grand_total)} incl. GST (labour {inr(job.labour_total)} + parts {inr(job.parts_total)} + GST {inr(job.gst_total)}).
                            Work {job.needs_reapproval ? 'stays on hold' : 'starts'} only after you approve.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2.5">
                            <button onClick={() => router.post(`/my/services/${job.id}/approve-estimate`)} className="rfx-btn rfx-btn-primary">
                                <CheckCircle2 className="h-4 w-4" /> Approve estimate
                            </button>
                            {job.status === 'inspection' && (
                                <button onClick={() => confirm('Reject this estimate? The workshop will revise it.') && router.post(`/my/services/${job.id}/reject-estimate`)}
                                    className="rfx-btn rfx-btn-outline !border-red-200 !text-red-700">
                                    <XCircle className="h-4 w-4" /> Reject estimate
                                </button>
                            )}
                        </div>
                    </div>
                )}
                {job.estimate_status === 'rejected' && (
                    <p className="mt-5 rounded-[20px] border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-800">
                        You rejected the estimate — the workshop is revising it. No work has started.
                    </p>
                )}

                <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.3fr_.7fr]">
                    <div className="rfx-card overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
                            <h2 className="font-black text-[#001233]">Estimate / bill</h2>
                            <Link href={`/my/services/${job.id}/invoice`} className="rfx-btn rfx-btn-outline !px-4 !py-2 text-sm"><Printer className="h-4 w-4" /> Invoice</Link>
                        </div>
                        <JobItemsTable job={job} />
                        {job.next_service_date && (
                            <p className="border-t border-slate-100 px-5 py-4 text-sm font-bold text-slate-700">
                                Next service reminder: {fmtD(job.next_service_date)}{job.next_service_km ? ` · at ${job.next_service_km.toLocaleString('en-IN')} km` : ''}
                            </p>
                        )}
                    </div>
                    <div className="space-y-5">
                        <div className="rfx-card p-5">
                            <h2 className="font-black text-[#001233]">Timeline</h2>
                            <ol className="mt-3 space-y-3">
                                {(job.events ?? []).map((ev) => (
                                    <li key={ev.id} className="flex gap-3">
                                        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#2e86ff]" />
                                        <span className="text-sm"><b className="text-slate-900">{titleCase(ev.status)}</b>
                                            <span className="block font-semibold text-slate-500">{ev.note}</span>
                                            <span className="block text-xs font-semibold text-slate-400">{fmtDT(ev.created_at)}</span></span>
                                    </li>
                                ))}
                            </ol>
                        </div>
                        {history.length > 0 && (
                            <div className="rfx-card p-5">
                                <h2 className="font-black text-[#001233]">History — {job.vehicle_registration}</h2>
                                <ul className="mt-3 space-y-2">{history.map((h) => (
                                    <li key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
                                        <span><Link href={`/my/services/${h.id}`} className="text-sm font-bold text-[#0047ab] hover:underline">{h.job_code}</Link>
                                            <span className="block text-xs font-semibold text-slate-500">{fmtDT(h.created_at)} · {h.store?.city}</span></span>
                                        <span className="flex items-center gap-2"><Badge value={h.status} /><b className="text-sm">{inr(h.grand_total)}</b></span>
                                    </li>))}</ul>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </PublicLayout>
    );
}
