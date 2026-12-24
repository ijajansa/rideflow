import { Head, Link, router, useForm } from '@inertiajs/react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Category, Paginator } from '@/types';

export default function Categories({ categories, editing }: { categories: Paginator<Category>; editing: Category | null }) {
    const form = useForm({ name: editing?.name ?? '', description: editing?.description ?? '', hourly_price: editing?.hourly_price ?? '', daily_price: editing?.daily_price ?? '', weekly_price: editing?.weekly_price ?? '', deposit_amount: editing?.deposit_amount ?? '', is_active: editing?.is_active ?? true, sort_order: editing?.sort_order ?? 0 });
    const submit = (e: React.FormEvent) => { e.preventDefault(); editing ? form.put(`/admin/categories/${editing.id}`) : form.post('/admin/categories', { onSuccess: () => form.reset() }); };
    const price = (label: string, key: 'hourly_price' | 'daily_price' | 'weekly_price' | 'deposit_amount') => (
        <Field label={label} error={form.errors[key]}><input type="number" min={0} step="1" required value={form.data[key]} onChange={(e) => form.setData(key, e.target.value)} className="rf-input" placeholder="₹" /></Field>
    );
    return (
        <PanelLayout>
            <Head title="Categories & Pricing" />
            <PageHead title="Categories & pricing" subtitle="Superadmin-only pricing. Vendors add bikes into these categories but can never change a price." />
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900"><Lock className="mt-0.5 h-4 w-4 shrink-0" /> Best-price billing: a 25-hour trip is billed as 1 day + 1 hour, an 8-day trip as 1 week + 1 day — whichever mix is cheapest for the rider.</div>
            <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
                <form onSubmit={submit} className="rf-card p-6">
                    <h2 className="flex items-center gap-2 font-black">{editing ? <><Pencil className="h-4 w-4 text-blue-600" /> Edit {editing.name}</> : <><Plus className="h-4 w-4 text-blue-600" /> New category</>}</h2>
                    <div className="mt-5 space-y-4">
                        <Field label="Category name" error={form.errors.name}><input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" placeholder="Scooter / Sports / Cruiser…" /></Field>
                        <Field label="Description" error={form.errors.description}><textarea rows={2} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className="rf-input" /></Field>
                        <div className="grid grid-cols-2 gap-4">
                            {price('Hourly price (₹)', 'hourly_price')}{price('Daily price (₹)', 'daily_price')}
                            {price('Weekly price (₹)', 'weekly_price')}{price('Refundable deposit (₹)', 'deposit_amount')}
                        </div>
                        <div className="grid grid-cols-2 items-end gap-4">
                            <Field label="Sort order"><input type="number" min={0} value={form.data.sort_order} onChange={(e) => form.setData('sort_order', Number(e.target.value))} className="rf-input" /></Field>
                            <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold text-slate-700"><input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} className="h-4 w-4 accent-blue-500" /> Active</label>
                        </div>
                        <div className="flex gap-2"><button disabled={form.processing} className="rf-btn rf-btn-han flex-1">{editing ? 'Save pricing' : 'Create category'}</button>{editing && <Link href="/admin/categories" className="rf-btn rf-btn-ghost">Cancel</Link>}</div>
                    </div>
                </form>
                <div className="rf-card overflow-hidden">
                    {categories.data.length === 0 ? <Empty text="No categories yet." /> : (
                        <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Category</th><th className="rf-th">Hourly</th><th className="rf-th">Daily</th><th className="rf-th">Weekly</th><th className="rf-th">Deposit</th><th className="rf-th">Bikes</th><th className="rf-th">Status</th><th className="rf-th text-right">Actions</th></tr></thead>
                            <tbody>{categories.data.map((c) => <tr key={c.id}>
                                <td className="rf-td"><b className="text-slate-900">{c.name}</b><span className="block max-w-36 truncate text-xs text-slate-400">{c.description}</span></td>
                                <td className="rf-td font-bold">{inr(c.hourly_price)}</td><td className="rf-td font-bold">{inr(c.daily_price)}</td>
                                <td className="rf-td font-black text-blue-700">{inr(c.weekly_price)}</td><td className="rf-td font-bold">{inr(c.deposit_amount)}</td>
                                <td className="rf-td font-bold">{c.bikes_count}</td><td className="rf-td"><Badge value={c.is_active ? 'active' : 'inactive'} /></td>
                                <td className="rf-td"><div className="flex justify-end gap-1.5">
                                    <Link href={`/admin/categories?edit=${c.id}`} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-blue-100" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                                    <button onClick={() => confirm(`Delete category ${c.name}?`) && router.delete(`/admin/categories/${c.id}`)} className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                                </div></td></tr>)}</tbody></table></div>
                    )}
                    <Pagination paginator={categories} label="categories" />
                </div>
            </div>
        </PanelLayout>
    );
}
