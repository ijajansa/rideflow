import { Head, Link, router } from '@inertiajs/react';
import { CheckCheck, ExternalLink } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { GpsAlertRow, Paginator } from '@/types';

export default function GpsAlerts({ base, alerts, filters, openCount }: {
    base: string; alerts: Paginator<GpsAlertRow>; filters: { filter?: string; type?: string }; openCount: number;
}) {
    const go = (params: Record<string, string | undefined>) => router.get(`${base}/gps/alerts`, params, { preserveScroll: true });
    return (
        <PanelLayout>
            <Head title="GPS Alerts" />
            <PageHead title="GPS alerts"
                subtitle={`Geofence exits, overspeeding, offline devices and overdue trips — with last known location. ${openCount} open.`}
                action={<Link href={`${base}/gps`} className="rf-btn rf-btn-han">Fleet map</Link>} />
            <div className="mb-5 flex flex-wrap gap-2">
                {[['', 'All alerts'], ['open', `Open (${openCount})`]].map(([v, label]) => (
                    <button key={label} onClick={() => go({ filter: v || undefined, type: filters.type })}
                        className={`rfx-chip ${(!filters.filter && !v) || filters.filter === v ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>{label}</button>
                ))}
                <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                {['geofence', 'overspeed', 'offline', 'overdue'].map((t) => (
                    <button key={t} onClick={() => go({ filter: filters.filter, type: filters.type === t ? undefined : t })}
                        className={`rfx-chip capitalize ${filters.type === t ? 'bg-[#0047ab] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>{t}</button>
                ))}
            </div>
            <section className="rf-card overflow-hidden">
                {alerts.data.length === 0 ? <Empty text="No GPS alerts match this filter." /> : (
                    <div className="rf-table-wrap">
                        <table className="rf-table">
                            <thead><tr>
                                <th className="rf-th">Alert</th><th className="rf-th">Bike</th><th className="rf-th">Store</th>
                                <th className="rf-th">When</th><th className="rf-th">Location</th><th className="rf-th">Status</th><th className="rf-th"></th>
                            </tr></thead>
                            <tbody>
                                {alerts.data.map((a) => (
                                    <tr key={a.id} className={a.acknowledged_at ? 'opacity-60' : ''}>
                                        <td className="rf-td max-w-[420px]">
                                            <Badge value={a.type} />
                                            <p className="mt-1.5 font-semibold leading-relaxed text-slate-700">{a.message}</p>
                                        </td>
                                        <td className="rf-td">
                                            <Link href={`${base}/gps/bikes/${a.bike_id}`} className="font-extrabold text-[#0047ab] hover:underline">{a.bike?.name}</Link>
                                            <span className="block text-xs font-semibold text-slate-400">{a.bike?.registration_number}</span>
                                        </td>
                                        <td className="rf-td font-semibold">{a.store?.name}<span className="block text-xs text-slate-400">{a.store?.city}</span></td>
                                        <td className="rf-td whitespace-nowrap font-semibold">{new Date(a.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
                                        <td className="rf-td">
                                            {a.map_url
                                                ? <a href={a.map_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-extrabold text-[#0047ab] hover:underline">Google Maps <ExternalLink className="h-3 w-3" /></a>
                                                : <span className="text-slate-400">—</span>}
                                        </td>
                                        <td className="rf-td font-semibold">
                                            {a.acknowledged_at
                                                ? <span className="text-emerald-600">Acknowledged{a.acknowledger ? ` by ${a.acknowledger.name}` : ''}</span>
                                                : <span className="text-amber-600">Open</span>}
                                        </td>
                                        <td className="rf-td">
                                            {!a.acknowledged_at && (
                                                <button onClick={() => router.post(`${base}/gps/alerts/${a.id}/acknowledge`, {}, { preserveScroll: true })}
                                                    className="rf-btn rf-btn-ghost !px-3.5 !py-2"><CheckCheck className="h-4 w-4" /> Acknowledge</button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination paginator={alerts} label="alerts" />
            </section>
        </PanelLayout>
    );
}
