import { Head, Link, router } from '@inertiajs/react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, Empty, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { Bike, Category, Paginator, Store } from '@/types';

export default function BikesIndex({ bikes, filters, stores, categories }: { bikes: Paginator<Bike>; filters: Record<string, string>; stores: Store[]; categories: Category[] }) {
    const base = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/panel';
    const apply = (e: React.FormEvent) => { e.preventDefault(); const f = e.target as any; router.get(`${base}/bikes`, { q: f.q.value || undefined, store_id: f.store_id.value || undefined, category_id: f.category_id.value || undefined, status: f.status.value || undefined }, { preserveState: true }); };
    return (
        <PanelLayout>
            <Head title="My Bikes" />
            <PageHead title={base === '/admin' ? 'All bikes' : 'My bikes'} subtitle={base === '/admin' ? 'Every vendor fleet — superadmin can add, edit and remove bikes in any store.' : 'Your fleet across your stores. Status controls public visibility.'} action={<Link href={`${base}/bikes/create`} className="rf-btn rf-btn-han"><Plus className="h-4 w-4" /> Add bike</Link>} />
            <div className="rf-card overflow-hidden">
                <form onSubmit={apply} className="flex flex-wrap gap-2 p-4">
                    <label className="flex min-w-44 flex-1 items-center gap-2 rounded-xl border border-slate-300 px-3"><Search className="h-4 w-4 text-slate-400" /><input name="q" defaultValue={filters.q ?? ''} placeholder="Search name, model, registration…" className="w-full py-2.5 text-sm font-semibold outline-none" /></label>
                    <select name="store_id" defaultValue={filters.store_id ?? ''} className="rf-input !w-auto"><option value="">All my stores</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.city}</option>)}</select>
                    <select name="category_id" defaultValue={filters.category_id ?? ''} className="rf-input !w-auto"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                    <select name="status" defaultValue={filters.status ?? ''} className="rf-input !w-auto"><option value="">All statuses</option>{['available', 'on_trip', 'maintenance', 'inactive'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
                    <button className="rf-btn rf-btn-dark">Filter</button>
                </form>
                {bikes.data.length === 0 ? <Empty text="No bikes match — add your first bike to start renting." /> : (
                    <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Bike</th><th className="rf-th">Store</th><th className="rf-th">Category</th><th className="rf-th">Fuel / CC</th><th className="rf-th">Odometer</th><th className="rf-th">Insurance</th><th className="rf-th">Status</th><th className="rf-th text-right">Actions</th></tr></thead>
                        <tbody>{bikes.data.map((b) => <tr key={b.id}>
                            <td className="rf-td"><span className="flex items-center gap-3"><img src={b.image_url} alt="" className="h-10 w-14 rounded-lg object-cover" /><span><Link href={`${base}/bikes/${b.id}`} className="font-bold text-slate-900 hover:text-blue-700">{b.name}</Link><span className="block text-xs text-slate-400">{b.registration_number} · {b.year}</span></span></span></td>
                            <td className="rf-td">{b.store?.city}<span className="block max-w-44 truncate text-xs text-slate-400">{b.store?.name}</span></td>
                            <td className="rf-td">{b.category?.name}</td>
                            <td className="rf-td">{b.fuel === 'electric' ? 'Electric' : `${b.cc ?? '—'}cc petrol`}</td>
                            <td className="rf-td">{b.odometer.toLocaleString('en-IN')} km</td>
                            <td className="rf-td">{b.insurance_expiry ?? '—'}</td>
                            <td className="rf-td"><Badge value={b.status} /></td>
                            <td className="rf-td"><div className="flex justify-end gap-1.5">
                                <Link href={`${base}/bikes/${b.id}`} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-blue-100" aria-label="View"><Eye className="h-4 w-4" /></Link>
                                <Link href={`${base}/bikes/${b.id}/edit`} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-blue-100" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                                <button onClick={() => confirm(`Remove ${b.name} (${b.registration_number})?`) && router.delete(`${base}/bikes/${b.id}`)} className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                            </div></td></tr>)}</tbody></table></div>
                )}
                <Pagination paginator={bikes} label="bikes" />
            </div>
        </PanelLayout>
    );
}
