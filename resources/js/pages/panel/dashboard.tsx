import { Head, Link, usePage } from '@inertiajs/react';
import { AlertTriangle, Plus } from 'lucide-react';
import { Badge, OpsStrip, PageHead, Stat } from '@/components/rideflow-ui';
import { WorkshopStrip } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Bike, SharedProps, Store, WorkshopStats } from '@/types';

export default function PanelDashboard({ stats, stores, recentBikes, expiring, ops, workshop }: { stats: Record<string, number>; stores: Store[]; recentBikes: Bike[]; expiring: Bike[]; ops?: Record<string, number>; workshop?: WorkshopStats }) {
    const { auth } = usePage<SharedProps>().props;
    return (
        <PanelLayout>
            <Head title="Dashboard" />
            <PageHead title={`Welcome, ${auth.user?.name?.split(' ')[0]}`} subtitle={auth.user?.role === 'vendor' ? `Fleet overview for ${auth.user.vendor_name}` : `Fleet overview for ${auth.user?.store_name}`} action={<span className="flex flex-wrap gap-2"><Link href="/panel/bikes/create" className="rf-btn rf-btn-ghost"><Plus className="h-4 w-4" /> Add bike</Link><Link href="/panel/bikes/create?vehicle_type=car" className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> Add car</Link></span>} />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat accent label="My fleet" value={stats.bikes} hint={`${stats.only_bikes ?? stats.bikes} bikes · ${stats.cars ?? 0} cars · across ${stats.stores} store${stats.stores === 1 ? '' : 's'}`} />
                <Stat label="Available" value={stats.available} hint="Ready to rent right now" />
                <Stat label="On trip" value={stats.on_trip} hint="Out with customers" />
                <Stat label="Maintenance" value={stats.maintenance} hint={`${stats.inactive} inactive`} />
            </div>
            <OpsStrip ops={ops} base="/panel" />
            <WorkshopStrip workshop={workshop} base="/panel" />
            {expiring.length > 0 && (
                <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Insurance / PUC expiring within 30 days: {expiring.map((b) => `${b.name} (${b.registration_number})`).join(', ')}.</span>
                </div>
            )}
            <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
                <div className="rf-card overflow-hidden">
                    <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-black">Latest vehicles</h2><Link href="/panel/bikes" className="text-sm font-bold text-blue-700">View all →</Link></div>
                    <div className="rf-table-wrap mt-2"><table className="rf-table"><thead><tr><th className="rf-th">Bike</th><th className="rf-th">Store</th><th className="rf-th">Category</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>{recentBikes.map((b) => <tr key={b.id}><td className="rf-td"><span className="flex items-center gap-3"><img src={b.image_url} alt="" className="h-10 w-14 rounded-lg object-cover" /><span><Link href={`/panel/bikes/${b.id}`} className="font-bold text-slate-900 hover:text-blue-700">{b.name}</Link><span className="block text-xs text-slate-400">{b.registration_number}</span></span></span></td><td className="rf-td">{b.store?.city}</td><td className="rf-td">{b.category?.name}</td><td className="rf-td"><Badge value={b.status} /></td></tr>)}</tbody></table></div>
                </div>
                <div className="rf-card p-5">
                    <div className="flex items-center justify-between"><h2 className="font-black">My stores</h2><Link href="/panel/stores" className="text-sm font-bold text-blue-700">Manage →</Link></div>
                    <ul className="mt-4 space-y-3">
                        {stores.map((s) => <li key={s.id} className="rounded-xl bg-slate-50 px-4 py-3"><div className="flex items-center justify-between gap-2"><b className="text-slate-800">{s.name}</b><Badge value={s.is_active ? 'active' : 'inactive'} /></div><p className="mt-1 text-xs font-semibold text-slate-500">{s.city} · {s.bikes_count} vehicles · delivery {inr(s.delivery_charge)}</p></li>)}
                    </ul>
                </div>
            </div>
        </PanelLayout>
    );
}
