import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/rideflow-ui';
import { fmtDT, JobItemsTable, panelBase } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import PublicLayout from '@/layouts/public-layout';
import { inr, titleCase } from '@/lib/format';
import type { PartSale, ServiceJob, SharedProps } from '@/types';

interface Props { kind: 'job' | 'sale'; job: ServiceJob | null; sale: PartSale | null; layout: 'panel' | 'public' }

export default function Invoice({ kind, job, sale, layout }: Props) {
    const { settings } = usePage<SharedProps>().props;
    const store = kind === 'job' ? job?.store : sale?.store;
    const code = kind === 'job' ? job?.job_code : sale?.sale_code;
    const back = layout === 'public' ? `/my/services/${job?.id}` : kind === 'job' ? `${panelBase()}/job-cards/${job?.id}` : `${panelBase()}/part-sales`;
    const body = (
        <div className={layout === 'public' ? 'mx-auto max-w-[780px] px-4 pb-10 pt-8 sm:px-6' : 'mx-auto max-w-[860px]'}>
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
                <Link href={back} className="rf-btn rf-btn-ghost"><ArrowLeft className="h-4 w-4" /> Back</Link>
                <button onClick={() => window.print()} className="rf-btn rf-btn-han"><Printer className="h-4 w-4" /> Print / save PDF</button>
            </div>
            <div className="rf-card overflow-hidden">
                <div className="rf-han-gradient p-6 text-white sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-200">{settings.site_name} · {store?.name}</p>
                            <h1 className="mt-1 text-2xl font-black sm:text-3xl">{kind === 'job' ? 'Service bill' : 'Spare parts invoice'}</h1>
                            <p className="mt-1 text-sm font-semibold text-blue-100">{code} · {store?.city}{store?.address ? ` · ${store.address}` : ''}</p>
                        </div>
                        <div className="text-right text-sm font-semibold text-blue-100">
                            <p>{fmtDT(kind === 'job' ? job?.delivered_at ?? job?.created_at : sale?.created_at)}</p>
                            {store?.phone && <p>{store.phone}</p>}
                        </div>
                    </div>
                </div>
                <div className="p-6 sm:p-7">
                    {kind === 'job' && job ? (
                        <>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <p className="text-lg font-black text-slate-900">{job.vehicle_model ?? titleCase(job.vehicle_type)} · {job.vehicle_registration}</p>
                                    <p className="text-sm font-semibold text-slate-500">
                                        {job.customer_name}{job.customer_phone ? ` · ${job.customer_phone}` : ''}
                                        {job.package ? ` · ${job.package.name}` : ''}{job.mechanic_name ? ` · Mechanic ${job.mechanic_name}` : ''}
                                    </p>
                                    {job.issue_description && <p className="mt-1 max-w-xl text-sm font-semibold text-slate-500">{job.issue_description}</p>}
                                </div>
                                <span className="flex gap-1.5"><Badge value={job.status} /><Badge value={job.payment_status} /></span>
                            </div>
                            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-100">
                                <JobItemsTable job={job} />
                            </div>
                            <dl className="mt-5 space-y-2 text-sm">
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Amount paid{job.payment_method && job.payment_method !== 'pending' && Number(job.amount_paid) > 0 ? ` (${job.payment_method.toUpperCase()})` : ''}</dt>
                                    <dd className="font-black text-emerald-600">{inr(job.amount_paid)}</dd></div>
                                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Balance due</dt>
                                    <dd className="font-black text-[#0047ab]">{inr(job.balance_due ?? 0)}</dd></div>
                                {job.next_service_date && (
                                    <div className="flex justify-between"><dt className="font-semibold text-slate-500">Next service reminder</dt>
                                        <dd className="font-bold">{new Date(job.next_service_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            {job.next_service_km ? ` · ${job.next_service_km.toLocaleString('en-IN')} km` : ''}</dd></div>
                                )}
                            </dl>
                        </>
                    ) : sale ? (
                        <>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <p className="text-lg font-black text-slate-900">{sale.customer_name}</p>
                                    <p className="text-sm font-semibold text-slate-500">{sale.customer_phone ?? ''}{sale.seller ? ` · Sold by ${sale.seller.name}` : ''}</p>
                                </div>
                                <span className="flex gap-1.5"><Badge value={sale.payment_method} /><Badge value={sale.payment_status} /></span>
                            </div>
                            <div className="rf-table-wrap mt-5 overflow-hidden rounded-2xl border border-slate-100">
                                <table className="rf-table">
                                    <thead><tr><th className="rf-th">Part</th><th className="rf-th">Qty</th><th className="rf-th">Rate (ex-GST)</th><th className="rf-th">GST</th><th className="rf-th text-right">Amount</th></tr></thead>
                                    <tbody>{(sale.items ?? []).map((it) => (
                                        <tr key={it.id}>
                                            <td className="rf-td"><b className="text-slate-900">{it.name_snapshot}</b>
                                                <span className="block text-xs font-semibold text-slate-400">{it.sku_snapshot}</span></td>
                                            <td className="rf-td">{it.qty}</td>
                                            <td className="rf-td">{inr(it.unit_price)}</td>
                                            <td className="rf-td">{Number(it.gst_percent)}% · {inr(it.line_gst)}</td>
                                            <td className="rf-td text-right font-black text-slate-900">{inr(it.line_total)}</td>
                                        </tr>))}</tbody>
                                    <tfoot className="border-t-2 border-slate-100 text-sm">
                                        <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">Subtotal (ex-GST)</td><td className="rf-td text-right font-bold">{inr(sale.subtotal)}</td></tr>
                                        <tr><td colSpan={4} className="rf-td font-semibold text-slate-500">GST</td><td className="rf-td text-right font-bold">{inr(sale.gst_total)}</td></tr>
                                        <tr><td colSpan={4} className="rf-td font-black text-slate-900">Grand total</td><td className="rf-td text-right text-base font-black text-[#0047ab]">{inr(sale.total)}</td></tr>
                                    </tfoot>
                                </table>
                            </div>
                        </>
                    ) : null}
                    <p className="mt-6 border-t border-slate-100 pt-4 text-xs font-semibold leading-relaxed text-slate-400">
                        Prices are ex-GST with GST shown per line. This is a computer-generated invoice from {settings.site_name}.
                        Support: {settings.support_phone} · {settings.support_email}
                    </p>
                </div>
            </div>
        </div>
    );
    const shell = (children: ReactNode) => (layout === 'public' ? <PublicLayout>{children}</PublicLayout> : <PanelLayout>{children}</PanelLayout>);
    return shell(<><Head title={`${kind === 'job' ? 'Service bill' : 'Invoice'} ${code}`} />{body}</>);
}
