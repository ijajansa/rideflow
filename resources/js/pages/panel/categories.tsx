import { Head, Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Category, Paginator } from '@/types';

export default function PanelCategories({ categories, vehicle = 'all' }: { categories: Paginator<Category>; vehicle?: string }) {
    return (
        <PanelLayout>
            <Head title="Category Pricing" />
            <PageHead title="Category pricing" subtitle="Set by the RideFlow platform — same fair price for every store." />
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900"><Lock className="mt-0.5 h-4 w-4 shrink-0" /> Pricing is superadmin-only. Add your bikes and cars into a category and they rent at these rates — car km limits and driver charges included.</div>
            <div className="mb-5 flex flex-wrap gap-2">
                {[['all', 'All categories'], ['bike', 'Bike categories'], ['car', 'Car categories']].map(([k, label]) => (
                    <Link key={k} href={k === 'all' ? '/panel/categories' : `/panel/categories?vehicle=${k}`}
                        className={`rfx-chip ${vehicle === k ? 'bg-[#0047ab] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>{label}</Link>
                ))}
            </div>
            <div className="rf-card overflow-hidden">
                {categories.data.length === 0 ? <Empty text="No categories yet." /> : (
                    <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Category</th><th className="rf-th">Hourly</th><th className="rf-th">Daily</th><th className="rf-th">Weekly</th><th className="rf-th">Refundable deposit</th><th className="rf-th">Status</th></tr></thead>
                        <tbody>{categories.data.map((c) => <tr key={c.id}>
                            <td className="rf-td"><span className="flex items-center gap-2"><b className="text-slate-900">{c.name}</b><Badge value={c.vehicle_type ?? 'bike'} /></span>
                            <span className="block max-w-72 truncate text-xs text-slate-400">{c.description}</span>
                            {c.vehicle_type === 'car' && <span className="block text-xs font-bold text-[#0047ab]">{c.km_per_day ? `${c.km_per_day} km/day · extra ${inr(c.extra_km_charge)}/km` : 'Unlimited km'}{c.driver_available ? ` · driver ${inr(c.driver_charge_per_day)}/day` : ' · self-drive'}</span>}</td>
                            <td className="rf-td font-bold">{inr(c.hourly_price)}</td><td className="rf-td font-bold">{inr(c.daily_price)}</td>
                            <td className="rf-td font-black text-blue-700">{inr(c.weekly_price)}</td><td className="rf-td font-bold">{inr(c.deposit_amount)}</td>
                            <td className="rf-td"><Badge value={c.is_active ? 'active' : 'inactive'} /></td></tr>)}</tbody></table></div>
                )}
                <Pagination paginator={categories} label="categories" />
            </div>
        </PanelLayout>
    );
}
