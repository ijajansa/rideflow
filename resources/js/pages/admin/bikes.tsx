import { Head, Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { Bike, Paginator } from '@/types';

export default function AdminBikes({ bikes, filters }: { bikes: Paginator<Bike>; filters: { q?: string; status?: string } }) {
    return (
        <PanelLayout>
            <Head title="All Bikes" />
            <PageHead title="All bikes" subtitle="Platform-wide fleet oversight. Vendors manage their own bikes from their panel." />
            <div className="rf-card overflow-hidden">
                <form onSubmit={(e) => { e.preventDefault(); const f = e.target as any; router.get('/admin/bikes', { q: f.q.value || undefined, status: f.status.value || undefined }, { preserveState: true }); }} className="flex flex-wrap gap-2 p-4">
                    <label className="flex min-w-44 flex-1 items-center gap-2 rounded-xl border border-slate-300 px-3"><Search className="h-4 w-4 text-slate-400" /><input name="q" defaultValue={filters.q ?? ''} placeholder="Search bike or registration…" className="w-full py-2.5 text-sm font-semibold outline-none" /></label>
                    <select name="status" defaultValue={filters.status ?? ''} className="rf-input !w-auto"><option value="">All statuses</option>{['available', 'on_trip', 'maintenance', 'inactive'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
                    <button className="rf-btn rf-btn-dark">Filter</button>
                </form>
                {bikes.data.length === 0 ? <Empty text="No bikes match." /> : (
                    <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Bike</th><th className="rf-th">Vendor / Store</th><th className="rf-th">City</th><th className="rf-th">Category</th><th className="rf-th">Odometer</th><th className="rf-th">GPS</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>{bikes.data.map((b) => <tr key={b.id}>
                            <td className="rf-td"><span className="flex items-center gap-3"><img src={b.image_url} alt="" className="h-10 w-14 rounded-lg object-cover" /><span><Link href={`/bikes/${b.id}`} className="font-bold text-slate-900 hover:text-blue-700">{b.name}</Link><span className="block text-xs text-slate-400">{b.registration_number}</span></span></span></td>
                            <td className="rf-td">{b.store?.vendor?.name}<span className="block text-xs text-slate-400">{b.store?.name}</span></td>
                            <td className="rf-td font-bold">{b.store?.city}</td><td className="rf-td">{b.category?.name}</td>
                            <td className="rf-td">{b.odometer.toLocaleString('en-IN')} km</td>
                            <td className="rf-td">{b.gps_device_id ? <span className="font-mono text-xs font-bold text-blue-700">{b.gps_device_id}</span> : <span className="text-slate-300">—</span>}</td>
                            <td className="rf-td"><Badge value={b.status} /></td></tr>)}</tbody></table></div>
                )}
                <Pagination paginator={bikes} label="bikes" />
            </div>
        </PanelLayout>
    );
}
