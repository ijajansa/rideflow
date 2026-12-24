import { Head, Link, router, useForm } from '@inertiajs/react';
import { Pencil, Search } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Paginator, Store } from '@/types';

export default function PanelStores({ stores, editing, filters, canEdit }: { stores: Paginator<Store>; editing: Store | null; filters: { q?: string }; canEdit: boolean }) {
    const form = useForm({ name: editing?.name ?? '', city: editing?.city ?? '', address: editing?.address ?? '', phone: editing?.phone ?? '', email: editing?.email ?? '', delivery_charge: editing?.delivery_charge ?? '', is_active: editing?.is_active ?? true, latitude: editing?.latitude ?? '', longitude: editing?.longitude ?? '', geofence_radius_km: editing?.geofence_radius_km ?? 25 });
    return (
        <PanelLayout>
            <Head title="My Stores" />
            <PageHead title="My stores" subtitle={canEdit ? 'Update store details and delivery charge. Vendor assignment is managed by the platform.' : 'Your assigned store.'} />
            <div className={`grid items-start gap-5 ${editing ? 'xl:grid-cols-[380px_1fr]' : ''}`}>
                {editing && (
                    <form onSubmit={(e) => { e.preventDefault(); form.put(`/panel/stores/${editing.id}`); }} className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black"><Pencil className="h-4 w-4 text-blue-600" /> Edit store</h2>
                        <div className="mt-5 space-y-4">
                            <Field label="Store name" error={form.errors.name}><input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" /></Field>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="City" error={form.errors.city}><input required value={form.data.city} onChange={(e) => form.setData('city', e.target.value)} className="rf-input" /></Field>
                                <Field label="Delivery charge (₹)" error={form.errors.delivery_charge}><input type="number" min={0} required value={form.data.delivery_charge} onChange={(e) => form.setData('delivery_charge', e.target.value)} className="rf-input" /></Field>
                            <Field label="Store latitude (GPS geofence centre)" error={form.errors.latitude}><input type="number" step="any" value={form.data.latitude} onChange={(e) => form.setData('latitude', e.target.value)} className="rf-input" placeholder="18.5362" /></Field>
                            <Field label="Store longitude" error={form.errors.longitude}><input type="number" step="any" value={form.data.longitude} onChange={(e) => form.setData('longitude', e.target.value)} className="rf-input" placeholder="73.8939" /></Field>
                            <Field label="Geofence radius (km)" error={form.errors.geofence_radius_km}><input type="number" min={1} max={500} value={form.data.geofence_radius_km} onChange={(e) => form.setData('geofence_radius_km', e.target.value)} className="rf-input" /></Field>
                            </div>
                            <Field label="Address" error={form.errors.address}><textarea rows={2} value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} className="rf-input" /></Field>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Phone" error={form.errors.phone}><input value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} className="rf-input" /></Field>
                                <Field label="Email" error={form.errors.email}><input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className="rf-input" /></Field>
                            </div>
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} className="h-4 w-4 accent-blue-500" /> Active (visible on public portal)</label>
                            <div className="flex gap-2"><button disabled={form.processing} className="rf-btn rf-btn-han flex-1">Save store</button><Link href="/panel/stores" className="rf-btn rf-btn-ghost">Cancel</Link></div>
                        </div>
                    </form>
                )}
                <div className="rf-card overflow-hidden">
                    <form onSubmit={(e) => { e.preventDefault(); router.get('/panel/stores', { q: (e.target as any).q.value || undefined }, { preserveState: true }); }} className="flex gap-2 p-4">
                        <label className="flex flex-1 items-center gap-2 rounded-xl border border-slate-300 px-3"><Search className="h-4 w-4 text-slate-400" /><input name="q" defaultValue={filters.q ?? ''} placeholder="Search my stores…" className="w-full py-2.5 text-sm font-semibold outline-none" /></label>
                        <button className="rf-btn rf-btn-dark">Search</button>
                    </form>
                    {stores.data.length === 0 ? <Empty text="No stores assigned yet — ask the platform team." /> : (
                        <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Store</th><th className="rf-th">City</th><th className="rf-th">Contact</th><th className="rf-th">Delivery</th><th className="rf-th">Bikes</th><th className="rf-th">Status</th>{canEdit && <th className="rf-th text-right">Actions</th>}</tr></thead>
                            <tbody>{stores.data.map((s) => <tr key={s.id}>
                                <td className="rf-td"><b className="text-slate-900">{s.name}</b><span className="block max-w-60 truncate text-xs text-slate-400">{s.address}</span></td>
                                <td className="rf-td font-bold">{s.city}</td><td className="rf-td">{s.phone ?? '—'}<span className="block text-xs text-slate-400">{s.email ?? ''}</span></td>
                                <td className="rf-td font-bold">{inr(s.delivery_charge)}</td><td className="rf-td font-bold">{s.bikes_count}</td>
                                <td className="rf-td"><Badge value={s.is_active ? 'active' : 'inactive'} /></td>
                                {canEdit && <td className="rf-td"><div className="flex justify-end"><Link href={`/panel/stores?edit=${s.id}`} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-blue-100" aria-label="Edit"><Pencil className="h-4 w-4" /></Link></div></td>}
                            </tr>)}</tbody></table></div>
                    )}
                    <Pagination paginator={stores} label="stores" />
                </div>
            </div>
        </PanelLayout>
    );
}
