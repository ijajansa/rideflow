import { Head, Link } from '@inertiajs/react';
import { Wrench } from 'lucide-react';
import { Badge, Empty, Pagination } from '@/components/rideflow-ui';
import { fmtDT, JobTimeline } from '@/components/workshop-ui';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { Paginator, ServiceJob } from '@/types';
import { CustomerHead, CustomerTabs } from './shared';

export default function MyServices({ jobs }: { jobs: Paginator<ServiceJob> }) {
    return (
        <PublicLayout>
            <Head title="My services" />
            <div className="rfx-wrap max-w-[1080px] pb-6 pt-8">
                <CustomerHead title="My services" subtitle="Newest job first — track your vehicle, approve estimates and download the GST bill." />
                <CustomerTabs active="/my/services" />
                <p className="mb-5"><Link href="/book-service" className="rfx-btn rfx-btn-primary"><Wrench className="h-4 w-4" /> Book a service</Link></p>
                {jobs.data.length === 0 ? (
                    <div className="rfx-card"><Empty title="No services yet" text="Book a bike or car service and track it here from inspection to delivery." /></div>
                ) : (
                    <div className="space-y-4">
                        {jobs.data.map((j) => (
                            <article key={j.id} className="rfx-card rfx-card-hover p-5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <Link href={`/my/services/${j.id}`} className="text-lg font-black hover:text-blue-700">
                                            {j.vehicle_model ?? titleCase(j.vehicle_type)} · {j.vehicle_registration}
                                        </Link>
                                        <p className="text-[13px] font-semibold text-slate-500">
                                            {j.job_code} · {j.package?.name ?? 'Issue-based service'} · {j.store?.name}, {j.store?.city}
                                        </p>
                                        <p className="text-[13px] font-semibold text-slate-500">Booked {fmtDT(j.created_at)} · slot {fmtDT(j.scheduled_at)}</p>
                                    </div>
                                    <span className="flex flex-col items-end gap-1.5">
                                        <span className="flex gap-1.5"><Badge value={j.status} /><Badge value={j.payment_status} /></span>
                                        <b className="text-[#0047ab]">{inr(j.grand_total)}</b>
                                    </span>
                                </div>
                                <div className="mt-4"><JobTimeline job={j} /></div>
                                {(j.needs_reapproval || (j.status === 'inspection' && j.estimate_status === 'pending')) && (
                                    <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
                                        {j.needs_reapproval ? 'Additional work needs your re-approval.' : 'Your estimate is ready — approve it so work can start.'}
                                        {' '}<Link href={`/my/services/${j.id}`} className="text-[#0047ab] underline">Review estimate →</Link>
                                    </p>
                                )}
                            </article>
                        ))}
                    </div>
                )}
                <div className="rfx-card mt-5"><Pagination paginator={jobs} label="services" /></div>
            </div>
        </PublicLayout>
    );
}
