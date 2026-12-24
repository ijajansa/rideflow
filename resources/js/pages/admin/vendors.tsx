import { Head, Link, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { Paginator } from '@/types';

interface Vendor { id: number; name: string; email?: string | null; phone?: string | null; status: string; notes?: string | null; stores_count: number; bikes_count: number; owner?: { name: string; email: string } | null }

export default function Vendors({ vendors, editing, filters }: { vendors: Paginator<Vendor>; editing: Vendor | null; filters: { q?: string } }) {
    const form = useForm({ name: editing?.name ?? '', email: editing?.email ?? '', phone: editing?.phone ?? '', status: editing?.status ?? 'active', notes: editing?.notes ?? '', owner_name: '', owner_email: '', owner_password: '' });
    const submit = (e: React.FormEvent) => { e.preventDefault(); editing ? form.put(`/admin/vendors/${editing.id}`) : form.post('/admin/vendors', { onSuccess: () => form.reset() }); };
    return (
        <PanelLayout>
            <Head title="Vendors" />
            <PageHead title="Vendors" subtitle="Rental businesses on RideFlow. Creating a vendor also creates its owner login." />
            <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
                <form onSubmit={submit} className="rf-card p-6">
                    <h2 className="flex items-center gap-2 font-black">{editing ? <><Pencil className="h-4 w-4 text-blue-600" /> Edit vendor</> : <><Plus className="h-4 w-4 text-blue-600" /> New vendor</>}</h2>
                    <div className="mt-5 space-y-4">
                        <Field label="Business name" error={form.errors.name}><input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" placeholder="e.g. Deccan Rides" /></Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Business email" error={form.errors.email}><input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className="rf-input" /></Field>
                            <Field label="Phone" error={form.errors.phone}><input value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} className="rf-input" /></Field>
                        </div>
                        <Field label="Status"><select value={form.data.status} onChange={(e) => form.setData('status', e.target.value)} className="rf-input"><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
                        {!editing && <>
                            <div className="rounded-2xl bg-blue-50 p-4">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-800">Owner login</p>
                                <div className="mt-3 space-y-3">
                                    <Field label="Owner name" error={form.errors.owner_name}><input required value={form.data.owner_name} onChange={(e) => form.setData('owner_name', e.target.value)} className="rf-input" /></Field>
                                    <Field label="Owner email" error={form.errors.owner_email}><input type="email" required value={form.data.owner_email} onChange={(e) => form.setData('owner_email', e.target.value)} className="rf-input" /></Field>
                                    <Field label="Temporary password (blank = auto-generate)" error={form.errors.owner_password}><input value={form.data.owner_password} onChange={(e) => form.setData('owner_password', e.target.value)} className="rf-input" placeholder="Shown once after creation" /></Field>
                                </div>
                            </div>
                        </>}
                        <Field label="Notes" error={form.errors.notes}><textarea rows={2} value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} className="rf-input" /></Field>
                        <div className="flex gap-2">
                            <button disabled={form.processing} className="rf-btn rf-btn-han flex-1">{editing ? 'Save vendor' : 'Create vendor + owner'}</button>
                            {editing && <Link href="/admin/vendors" className="rf-btn rf-btn-ghost">Cancel</Link>}
                        </div>
                    </div>
                </form>
                <div className="rf-card overflow-hidden">
                    <form onSubmit={(e) => { e.preventDefault(); router.get('/admin/vendors', { q: (e.target as any).q.value || undefined }, { preserveState: true }); }} className="flex gap-2 p-4">
                        <label className="flex flex-1 items-center gap-2 rounded-xl border border-slate-300 px-3"><Search className="h-4 w-4 text-slate-400" /><input name="q" defaultValue={filters.q ?? ''} placeholder="Search vendors…" className="w-full py-2.5 text-sm font-semibold outline-none" /></label>
                        <button className="rf-btn rf-btn-dark">Search</button>
                    </form>
                    {vendors.data.length === 0 ? <Empty text="No vendors yet — create the first one." /> : (
                        <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Vendor</th><th className="rf-th">Owner login</th><th className="rf-th">Stores</th><th className="rf-th">Bikes</th><th className="rf-th">Status</th><th className="rf-th text-right">Actions</th></tr></thead>
                            <tbody>{vendors.data.map((v) => <tr key={v.id}>
                                <td className="rf-td"><b className="text-slate-900">{v.name}</b><span className="block text-xs text-slate-400">{v.email ?? '—'} · {v.phone ?? '—'}</span></td>
                                <td className="rf-td">{v.owner ? <>{v.owner.name}<span className="block text-xs text-slate-400">{v.owner.email}</span></> : '—'}</td>
                                <td className="rf-td font-bold">{v.stores_count}</td><td className="rf-td font-bold">{v.bikes_count}</td>
                                <td className="rf-td"><Badge value={v.status} /></td>
                                <td className="rf-td"><div className="flex justify-end gap-1.5">
                                    <Link href={`/admin/vendors?edit=${v.id}`} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-blue-100" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                                    <button onClick={() => confirm(`Delete ${v.name} with its stores and bikes?`) && router.delete(`/admin/vendors/${v.id}`)} className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                                </div></td></tr>)}</tbody></table></div>
                    )}
                    <Pagination paginator={vendors} label="vendors" />
                </div>
            </div>
        </PanelLayout>
    );
}
