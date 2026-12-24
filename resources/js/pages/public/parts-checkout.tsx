import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { CreditCard, LogIn, MapPin, Package, ShieldCheck, Store, Truck, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PartImage, useCart } from '@/components/parts-shop-ui';
import { Empty } from '@/components/rideflow-ui';
import PublicLayout from '@/layouts/public-layout';
import { cartTotals, clearCart } from '@/lib/parts-cart';
import { inr } from '@/lib/format';
import type { DeliveryConfig, SharedProps } from '@/types';

interface Customer { name: string; phone?: string | null; email: string; address?: string | null; city?: string | null; pincode?: string | null }
interface Props { customer: Customer | null; delivery: DeliveryConfig; razorpay: { configured: boolean; key?: string | null } }

export default function PartsCheckout({ customer, delivery, razorpay }: Props) {
    const { auth } = usePage<SharedProps>().props;
    const lines = useCart();
    const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const totals = cartTotals(lines, fulfillment, delivery);
    const form = useForm({
        items: [] as { spare_part_id: number; qty: number }[],
        fulfillment: 'pickup', customer_name: customer?.name ?? '', customer_phone: customer?.phone ?? '',
        delivery_address: customer?.address ?? '', delivery_city: customer?.city ?? '',
        delivery_pincode: customer?.pincode ?? '', payment_method: 'pay_at_store', notes: '',
    });
    useEffect(() => {
        form.setData('items', lines.map((l) => ({ spare_part_id: l.part_id, qty: l.qty })));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lines.map((l) => `${l.part_id}:${l.qty}`).join(',')]);
    useEffect(() => { form.setData('fulfillment', fulfillment); }, [fulfillment]); // eslint-disable-line react-hooks/exhaustive-deps

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/parts/checkout', { onSuccess: () => clearCart() });
    };
    const err = (k: string) => (form.errors as Record<string, string>)[k];

    return (
        <PublicLayout>
            <Head title="Parts checkout" />
            <div className="rfx-wrap pb-4 pt-6 sm:pt-10">
                <p className="rfx-eyebrow bg-blue-50 text-[#0047ab]"><Package className="h-3.5 w-3.5" /> Parts shop checkout</p>
                <h1 className="mt-3 text-3xl font-black tracking-tight text-[#001233] sm:text-4xl">Checkout</h1>

                {lines.length === 0 ? (
                    <div className="rfx-card mt-6">
                        <Empty title="Your cart is empty" text="Add spare parts first — your guest cart stays saved in this browser." />
                        <p className="pb-8 text-center"><Link href="/parts" className="rfx-btn rfx-btn-primary">Browse spare parts</Link></p>
                    </div>
                ) : !customer ? (
                    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
                        <div className="rfx-card p-6 sm:p-8">
                            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#0047ab] ring-1 ring-blue-100"><LogIn className="h-7 w-7" /></span>
                            <h2 className="mt-4 text-2xl font-black text-[#001233]">Log in to place your order</h2>
                            <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-slate-500">
                                You browsed and filled your cart as a guest — just like bike rental, login is needed
                                only at checkout so the store can confirm, pack and hand over your parts.
                                Your cart stays exactly as it is.
                            </p>
                            {auth.user && auth.user.role !== 'customer' && (
                                <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900 ring-1 ring-amber-100">
                                    You are signed in as {auth.user.role.replace('_', ' ')}. Parts orders need a customer account.
                                </p>
                            )}
                            <div className="mt-6 flex flex-wrap gap-2.5">
                                <Link href="/login?intended=%2Fparts%2Fcheckout" className="rfx-btn rfx-btn-primary !py-3">Log in &amp; checkout</Link>
                                <Link href="/register?intended=%2Fparts%2Fcheckout" className="rfx-btn rfx-btn-outline !py-3">Create free account</Link>
                            </div>
                        </div>
                        <Summary lines={lines} totals={totals} fulfillment={fulfillment} delivery={delivery} />
                    </div>
                ) : (
                    <form onSubmit={submit} className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
                        <div className="space-y-5">
                            <section className="rfx-card p-6">
                                <h2 className="font-black text-[#001233]">1 · Pickup or delivery?</h2>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    {([
                                        ['pickup', Store, 'Store pickup', `Free · ${lines[0].store_name}, ${lines[0].store_city}`],
                                        ['delivery', Truck, 'Home delivery', totals.freeDelivery ? 'Free — cart above ' + inr(delivery.free_above) : `${inr(delivery.charge)} · free above ${inr(delivery.free_above)}`],
                                    ] as const).map(([value, Icon, label, hint]) => (
                                        <button key={value} type="button" onClick={() => setFulfillment(value)}
                                            className={`rounded-2xl p-4 text-left ring-2 transition ${fulfillment === value ? 'bg-blue-50 ring-[#0047ab]' : 'bg-white ring-slate-200 hover:ring-blue-300'}`}>
                                            <Icon className="h-6 w-6 text-[#0047ab]" />
                                            <b className="mt-2 block text-[#001233]">{label}</b>
                                            <span className="text-[13px] font-semibold text-slate-500">{hint}</span>
                                        </button>
                                    ))}
                                </div>
                                {fulfillment === 'delivery' && (
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        <label className="sm:col-span-2"><span className="rfx-label">Delivery address</span>
                                            <input className="rfx-input" value={form.data.delivery_address} required
                                                onChange={(e) => form.setData('delivery_address', e.target.value)} placeholder="Flat, street, landmark" />
                                            {err('delivery_address') && <span className="rf-error">{err('delivery_address')}</span>}</label>
                                        <label><span className="rfx-label">City</span>
                                            <input className="rfx-input" value={form.data.delivery_city} required
                                                onChange={(e) => form.setData('delivery_city', e.target.value)} />
                                            {err('delivery_city') && <span className="rf-error">{err('delivery_city')}</span>}</label>
                                        <label><span className="rfx-label">Pincode</span>
                                            <input className="rfx-input" value={form.data.delivery_pincode} required
                                                onChange={(e) => form.setData('delivery_pincode', e.target.value)} />
                                            {err('delivery_pincode') && <span className="rf-error">{err('delivery_pincode')}</span>}</label>
                                    </div>
                                )}
                            </section>

                            <section className="rfx-card p-6">
                                <h2 className="font-black text-[#001233]">2 · Your details</h2>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <label><span className="rfx-label">Name</span>
                                        <input className="rfx-input" value={form.data.customer_name}
                                            onChange={(e) => form.setData('customer_name', e.target.value)} /></label>
                                    <label><span className="rfx-label">Phone</span>
                                        <input className="rfx-input" value={form.data.customer_phone} placeholder="+91 …"
                                            onChange={(e) => form.setData('customer_phone', e.target.value)} /></label>
                                    <label className="sm:col-span-2"><span className="rfx-label">Note for the store (optional)</span>
                                        <input className="rfx-input" value={form.data.notes} placeholder="e.g. Please keep it ready by evening"
                                            onChange={(e) => form.setData('notes', e.target.value)} /></label>
                                </div>
                            </section>

                            <section className="rfx-card p-6">
                                <h2 className="font-black text-[#001233]">3 · Payment</h2>
                                <div className="mt-4 space-y-2.5">
                                    {([
                                        ['pay_at_store', Wallet, fulfillment === 'delivery' ? 'Pay on delivery' : 'Pay at store', 'Cash / UPI / card when you receive the parts'],
                                        ['test', CreditCard, 'Test payment (demo)', 'Simulates a successful online payment — no real money'],
                                        ['razorpay', ShieldCheck, 'Razorpay online', razorpay.configured ? 'UPI, cards, netbanking via Razorpay' : 'Not configured yet — add Razorpay keys to enable'],
                                    ] as const).map(([value, Icon, label, hint]) => {
                                        const disabled = value === 'razorpay' && !razorpay.configured;
                                        return (
                                            <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-2xl p-4 ring-2 transition ${form.data.payment_method === value ? 'bg-blue-50 ring-[#0047ab]' : 'ring-slate-200 hover:ring-blue-300'} ${disabled ? 'cursor-not-allowed opacity-55' : ''}`}>
                                                <input type="radio" name="payment_method" value={value} disabled={disabled}
                                                    checked={form.data.payment_method === value}
                                                    onChange={() => form.setData('payment_method', value)} className="h-4 w-4 accent-[#0047ab]" />
                                                <Icon className="h-5 w-5 shrink-0 text-[#0047ab]" />
                                                <span><b className="block text-sm text-[#001233]">{label}</b>
                                                    <span className="text-[13px] font-semibold text-slate-500">{hint}</span></span>
                                            </label>
                                        );
                                    })}
                                </div>
                                {err('payment_method') && <span className="rf-error">{err('payment_method')}</span>}
                                {err('items') && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700 ring-1 ring-red-100">{err('items')}</p>}
                                <button type="submit" disabled={form.processing} className="rfx-btn rfx-btn-primary mt-5 w-full !py-3.5 text-base">
                                    {form.processing ? 'Placing order…' : `Place order · ${inr(totals.total)}`}
                                </button>
                                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-slate-400">
                                    <ShieldCheck className="h-3.5 w-3.5" /> Stock is reserved the moment you order · cancel free until packed · GST invoice included
                                </p>
                            </section>
                        </div>
                        <Summary lines={lines} totals={totals} fulfillment={fulfillment} delivery={delivery} />
                    </form>
                )}
            </div>
        </PublicLayout>
    );
}

function Summary({ lines, totals, fulfillment, delivery }: {
    lines: ReturnType<typeof useCart>; totals: ReturnType<typeof cartTotals>;
    fulfillment: 'pickup' | 'delivery'; delivery: DeliveryConfig;
}) {
    return (
        <aside className="rfx-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-[#001233]">
                <Store className="h-5 w-5 text-[#0047ab]" /> {lines[0]?.store_name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-[13px] font-semibold text-slate-500"><MapPin className="h-3.5 w-3.5" /> {lines[0]?.store_city}</p>
            <ul className="mt-4 space-y-3">
                {lines.map((l) => (
                    <li key={l.part_id} className="flex items-center gap-3">
                        <span className="h-11 w-14 shrink-0 overflow-hidden rounded-lg"><PartImage src={l.image_url} name={l.name} /></span>
                        <span className="min-w-0 flex-1">
                            <b className="block truncate text-sm text-slate-900">{l.name}</b>
                            <span className="text-xs font-semibold text-slate-500">{inr(l.selling_price)} + {Number(l.gst_percent)}% GST × {l.qty}</span>
                        </span>
                        <b className="text-sm text-[#001233]">{inr(l.price_incl_gst * l.qty)}</b>
                    </li>
                ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between"><dt className="font-semibold text-slate-500">Items (ex-GST)</dt><dd className="font-bold">{inr(totals.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="font-semibold text-slate-500">GST</dt><dd className="font-bold">{inr(totals.gst)}</dd></div>
                <div className="flex justify-between">
                    <dt className="font-semibold text-slate-500">{fulfillment === 'delivery' ? 'Delivery' : 'Store pickup'}</dt>
                    <dd className="font-bold">{totals.delivery > 0 ? inr(totals.delivery) : <span className="text-emerald-600">Free</span>}</dd>
                </div>
                {fulfillment === 'delivery' && !totals.freeDelivery && (
                    <p className="text-xs font-semibold text-slate-400">Add {inr(delivery.free_above - totals.itemsTotal)} more for free delivery.</p>
                )}
                <div className="flex justify-between border-t border-dashed border-slate-200 pt-2.5 text-base">
                    <dt className="font-black text-[#001233]">Grand total</dt><dd className="font-black text-[#0047ab]">{inr(totals.total)}</dd>
                </div>
            </dl>
            <Link href="/parts/cart" className="mt-4 block text-center text-sm font-extrabold text-[#0047ab] hover:underline">Edit cart</Link>
            <button type="button" onClick={() => router.get('/parts')} className="mt-1 block w-full text-center text-sm font-bold text-slate-400 hover:text-[#0047ab]">Continue shopping</button>
        </aside>
    );
}
