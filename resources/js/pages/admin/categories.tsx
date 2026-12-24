import { Head, Link, router, useForm } from '@inertiajs/react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Empty, Field, PageHead, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Category, Paginator } from '@/types';

export default function Categories({ categories, editing, vehicle = 'all' }: { categories: Paginator<Category>; editing: Category | null; vehicle?: string }) {
    const form = useForm({ name: editing?.name ?? '', description: editing?.description ?? '', vehicle_type: editing?.vehicle_type ?? (vehicle === 'car' ? 'car' : 'bike'),
        hourly_price: editing?.hourly_price ?? '', daily_price: editing?.daily_price ?? '', weekly_price: editing?.weekly_price ?? '', deposit_amount: editing?.deposit_amount ?? '',
        km_per_day: editing?.km_per_day ?? '', extra_km_charge: editing?.extra_km_charge ?? '',
        driver_available: editing?.driver_available ?? false, driver_charge_per_day: editing?.driver_charge_per_day ?? '',
        is_active: editing?.is_active ?? true, sort_order: editing?.sort_order ?? 0 });
    const submit = (e: React.FormEvent) => { e.preventDefault(); editing ? form.put(`/admin/categories/${editing.id}`) : form.post('/admin/categories', { onSuccess: () => form.reset() }); };
    const price = (label: string, key: 'hourly_price' | 'daily_price' | 'weekly_price' | 'deposit_amount') => (
        <Field label={label} error={form.errors[key]}><input type="number" min={0} step="1" required value={form.data[key]} onChange={(e) => form.setData(key, e.target.value)} className="rf-input" placeholder="₹" /></Field>
    );
    return (
        <PanelLayout>
            <Head title="Categories & Pricing" />
            <PageHead title="Categories & pricing" subtitle="Superadmin-only pricing for bikes and cars. Vendors add vehicles into these categories but can never change a price, km limit or driver charge." />
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900"><Lock className="mt-0.5 h-4 w-4 shrink-0" /> Best-price billing: a 25-hour trip is billed as 1 day + 1 hour, an 8-day trip as 1 week + 1 day — whichever mix is cheapest for the customer.</div>
            <div className="mb-5 flex flex-wrap gap-2">
                {[['all', 'All categories'], ['bike', 'Bike categories'], ['car', 'Car categories']].map(([k, label]) => (
                    <Link key={k} href={k === 'all' ? '/admin/categories' : `/admin/categories?vehicle=${k}`}
                        className={`rfx-chip ${vehicle === k ? 'bg-[#0047ab] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>{label}</Link>
                ))}
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
                <form onSubmit={submit} className="rf-card p-6">
                    <h2 className="flex items-center gap-2 font-black">{editing ? <><Pencil className="h-4 w-4 text-blue-600" /> Edit {editing.name}</> : <><Plus className="h-4 w-4 text-blue-600" /> New category</>}</h2>
                    <div className="mt-5 space-y-4">
                        <Field label="Vehicle type" error={form.errors.vehicle_type}>
                            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
                                {([['bike', 'Bike'], ['car', 'Car']] as const).map(([t, label]) => (
                                    <button key={t} type="button" onClick={() => form.setData('vehicle_type', t)}
                                        className={`rounded-xl px-4 py-2 text-sm font-black transition ${form.data.vehicle_type === t ? 'bg-[#0047ab] text-white' : 'text-slate-600 hover:bg-white'}`}>{label}</button>
                                ))}
                            </div>
                        </Field>
                        <Field label="Category name" error={form.errors.name}><input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className="rf-input" placeholder={form.data.vehicle_type === 'car' ? 'Hatchback / SUV / Luxury…' : 'Scooter / Sports / Cruiser…'} /></Field>
                        <Field label="Description" error={form.errors.description}><textarea rows={2} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className="rf-input" /></Field>
                        <div className="grid grid-cols-2 gap-4">
                            {price('Hourly price (₹)', 'hourly_price')}{price('Daily price (₹)', 'daily_price')}
                            {price('Weekly price (₹)', 'weekly_price')}{price('Refundable deposit (₹)', 'deposit_amount')}
                        </div>
                        {form.data.vehicle_type === 'car' && (
                            <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0047ab]">Car rental terms</p>
                                <div className="mt-3 grid grid-cols-2 gap-3">
                                    <Field label="Included km/day" error={form.errors.km_per_day}><input type="number" min={0} value={form.data.km_per_day} onChange={(e) => form.setData('km_per_day', e.target.value)} className="rf-input" placeholder="250" /></Field>
                                    <Field label="Extra km ₹/km" error={form.errors.extra_km_charge}><input type="number" min={0} step="0.5" value={form.data.extra_km_charge} onChange={(e) => form.setData('extra_km_charge', e.target.value)} className="rf-input" placeholder="10" /></Field>
                                    <Field label="Driver charge ₹/day" error={form.errors.driver_charge_per_day}><input type="number" min={0} value={form.data.driver_charge_per_day} onChange={(e) => form.setData('driver_charge_per_day', e.target.value)} className="rf-input" placeholder="900" /></Field>
                                    <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-semibold text-slate-700"><input type="checkbox" checked={!!form.data.driver_available} onChange={(e) => form.setData('driver_available', e.target.checked)} className="h-4 w-4 accent-blue-500" /> Driver available</label>
                                </div>
                            </div>
                        )}
                        <div className="grid grid-cols-2 items-end gap-4">
                            <Field label="Sort order"><input type="number" min={0} value={form.data.sort_order} onChange={(e) => form.setData('sort_order', Number(e.target.value))} className="rf-input" /></Field>
                            <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold text-slate-700"><input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} className="h-4 w-4 accent-blue-500" /> Active</label>
                        </div>
                        <div className="flex gap-2"><button disabled={form.processing} className="rf-btn rf-btn-han flex-1">{editing ? 'Save pricing' : 'Create category'}</button>{editing && <Link href="/admin/categories" className="rf-btn rf-btn-ghost">Cancel</Link>}</div>
                    </div>
                </form>
                <div className="rf-card overflow-hidden">
                    {categories.data.length === 0 ? <Empty text="No categories yet." /> : (
                        <div className="rf-table-wrap"><table className="rf-table"><thead><tr><th className="rf-th">Category</th><th className="rf-th">Hourly</th><th className="rf-th">Daily</th><th className="rf-th">Weekly</th><th className="rf-th">Deposit</th><th className="rf-th">Vehicles</th><th className="rf-th">Status</th><th className="rf-th text-right">Actions</th></tr></thead>
                            <tbody>{categories.data.map((c) => <tr key={c.id}>
                                <td className="rf-td"><span className="flex items-center gap-2"><b className="text-slate-900">{c.name}</b><Badge value={c.vehicle_type ?? 'bike'} /></span>
                                    <span className="block max-w-52 truncate text-xs text-slate-400">{c.description}</span>
                                    {c.vehicle_type === 'car' && <span className="block text-xs font-bold text-[#0047ab]">{c.km_per_day ? `${c.km_per_day} km/day · extra ${inr(c.extra_km_charge)}/km` : 'Unlimited km'}{c.driver_available ? ` · driver ${inr(c.driver_charge_per_day)}/day` : ' · self-drive'}</span>}</td>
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
