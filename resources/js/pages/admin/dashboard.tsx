import { Head, Link } from '@inertiajs/react';
import { Badge, OpsStrip, PageHead, Stat } from '@/components/rideflow-ui';
import { WorkshopStrip } from '@/components/workshop-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Bike, Category, WorkshopStats } from '@/types';

export default function AdminDashboard({ stats, recentBikes, categories, storesByCity, ops, workshop }: { stats: Record<string, number>; recentBikes: Bike[]; categories: Category[]; storesByCity: { city: string; total: number }[]; ops?: Record<string, number>; workshop?: WorkshopStats }) {
    return (
        <PanelLayout>
            <Head title="Superadmin Dashboard" />
            <PageHead title="Platform overview" subtitle="Every vendor, store and bike on RideFlow — pricing is controlled from here." action={<Link href="/admin/categories" className="rf-btn rf-btn-han">Manage pricing</Link>} />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat accent label="Total fleet" value={stats.bikes} hint={`${stats.only_bikes ?? stats.bikes} bikes · ${stats.cars ?? 0} cars · ${stats.available} available · ${stats.on_trip} on trip`} />
                <Stat label="Vendors" value={stats.vendors} hint="Rental businesses on the platform" />
                <Stat label="Stores" value={stats.stores} hint={`${stats.active_stores} active · ${storesByCity.map((s) => `${s.city} ${s.total}`).join(' · ')}`} />
                <Stat label="Categories" value={stats.categories} hint={`${stats.customers} registered customers`} />
            </div>
            <OpsStrip ops={ops} base="/admin" />
            <WorkshopStrip workshop={workshop} base="/admin" />
            <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
                <div className="rf-card overflow-hidden">
                    <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-black">Latest vehicles added</h2><Link href="/admin/bikes" className="text-sm font-bold text-blue-700">View all →</Link></div>
                    <div className="rf-table-wrap mt-2"><table className="rf-table"><thead><tr><th className="rf-th">Bike</th><th className="rf-th">Store</th><th className="rf-th">Category</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>{recentBikes.map((b) => <tr key={b.id}><td className="rf-td"><span className="flex items-center gap-3"><img src={b.image_url} alt="" className="h-10 w-14 rounded-lg object-cover" /><span><b className="text-slate-900">{b.name}</b><span className="block text-xs text-slate-400">{b.registration_number}</span></span></span></td><td className="rf-td">{b.store?.name}<span className="block text-xs text-slate-400">{b.store?.city}</span></td><td className="rf-td">{b.category?.name}</td><td className="rf-td"><Badge value={b.status} /></td></tr>)}</tbody></table></div>
                </div>
                <div className="rf-card p-5">
                    <div className="flex items-center justify-between"><h2 className="font-black">Category pricing</h2><Link href="/admin/categories" className="text-sm font-bold text-blue-700">Edit →</Link></div>
                    <ul className="mt-4 space-y-3">
                        {categories.map((c) => <li key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"><span className="font-bold text-slate-800">{c.name}</span><span className="text-sm font-semibold text-slate-500">{inr(c.hourly_price)}/h · {inr(c.daily_price)}/d · <b className="text-blue-700">{inr(c.weekly_price)}/wk</b></span></li>)}
                    </ul>
                    <p className="mt-4 text-xs font-semibold leading-relaxed text-slate-400">Only the superadmin can change these prices. Vendors see them read-only and add bikes & cars into categories.</p>
                </div>
            </div>
        </PanelLayout>
    );
}
