import { Head, Link, router, useForm } from '@inertiajs/react';
import { Check, Eye, Flag, HandCoins, Settings2, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { fmtDate, fmtDateTime, type Listing } from '@/components/marketplace-ui';
import { Badge, Empty, PageHead, Pagination, Stat } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import { inr } from '@/lib/format';
import type { Paginator } from '@/types';

interface Report { id: number; reason: string; details?: string | null; status: string; created_at?: string; listing?: { id: number; title: string } | null; listing_title?: string; reporter?: { name: string } | null; reporter_name?: string }
interface DealRow { id: number; final_price: number | string; status: string; created_at: string; listing?: { title: string } | null; listing_title?: string; buyer?: { name: string } | null; seller?: { name: string } | null }
interface Settings { marketplace_auto_approve: boolean | string | number; marketplace_listing_days: number | string; marketplace_listing_fee: number | string; marketplace_featured_fee: number | string; marketplace_commission_percent: number | string }
interface Props {
    stats: { live: number; pending: number; sold: number; expired: number; open_offers: number; deals_completed: number; gmv: number | string; listing_fees: number | string; featured_fees: number | string; open_reports: number };
    listings: Paginator<Listing>; reports: Report[]; deals: DealRow[]; settings: Settings;
    isSuperadmin: boolean; filters: { status?: string; q?: string; vehicle?: string };
}

export default function PanelMarketplace({ stats, listings, reports, deals, settings, isSuperadmin, filters }: Props) {
    const base = isSuperadmin ? '/admin/marketplace' : '/panel/marketplace';
    const [rejecting, setRejecting] = useState<number | null>(null);
    const [reason, setReason] = useState('');
    const settingsForm = useForm({
        marketplace_auto_approve: settings.marketplace_auto_approve === true || settings.marketplace_auto_approve === 1 || settings.marketplace_auto_approve === '1',
        marketplace_listing_days: String(settings.marketplace_listing_days ?? ''),
        marketplace_listing_fee: String(settings.marketplace_listing_fee ?? ''),
        marketplace_featured_fee: String(settings.marketplace_featured_fee ?? ''),
        marketplace_commission_percent: String(settings.marketplace_commission_percent ?? ''),
    });
    const act = (url: string, data: Record<string, string> = {}, confirmMsg?: string) => {
        if (confirmMsg && !window.confirm(confirmMsg)) return;
        router.post(url, data, { preserveScroll: true });
    };
    const filter = (patch: Record<string, string>) => {
        const params = Object.fromEntries(Object.entries({ ...filters, ...patch }).filter(([, v]) => v));
        router.get(base, params, { preserveScroll: true, preserveState: true });
    };

    return (
        <PanelLayout>
            <Head title="Marketplace" />
            <PageHead title="Marketplace" subtitle={isSuperadmin
                ? 'Moderate buy/sell listings, resolve reports and tune marketplace fees — newest listings first.'
                : 'Buy/sell marketplace activity on RideFlow — newest listings first. Moderation is handled by the platform team.'} />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                <Stat accent label="Live listings" value={stats.live} hint={`${stats.pending} pending approval`} />
                <Stat label="Sold" value={stats.sold} hint={`${stats.expired} expired`} />
                <Stat label="Open offers" value={stats.open_offers} hint={`${stats.deals_completed} deals completed`} />
                <Stat label="GMV (completed deals)" value={inr(stats.gmv)} hint={`Listing fees ${inr(stats.listing_fees)} · Featured ${inr(stats.featured_fees)}`} />
                <Stat label="Open reports" value={stats.open_reports} hint={stats.open_reports ? 'Needs review below' : 'All clear'} />
            </div>

            <form onSubmit={(e) => { e.preventDefault(); filter({ q: (e.currentTarget.elements.namedItem('q') as HTMLInputElement).value }); }}
                className="rf-card mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <input name="q" defaultValue={filters.q ?? ''} className="rf-input flex-1" placeholder="Search brand, model, seller, city…" />
                <select className="rf-input sm:w-48" value={filters.vehicle ?? ''} onChange={(e) => filter({ vehicle: e.target.value })} aria-label="Vehicle">
                    <option value="">Bikes &amp; cars</option><option value="bike">Bikes</option><option value="car">Cars</option>
                </select>
                <select className="rf-input sm:w-52" value={filters.status ?? ''} onChange={(e) => filter({ status: e.target.value })} aria-label="Status">
                    <option value="">All statuses</option>
                    <option value="pending_approval">Pending approval</option><option value="live">Live</option>
                    <option value="draft">Draft</option><option value="sold">Sold</option>
                    <option value="expired">Expired</option><option value="rejected">Rejected</option>
                </select>
                <button className="rf-btn rf-btn-han shrink-0">Search</button>
            </form>

            <div className="rf-card mt-5 overflow-hidden">
                <h2 className="flex items-center gap-2 px-5 pt-5 text-lg font-black text-[#00285E]"><HandCoins className="h-5 w-5 text-blue-600" /> Listings</h2>
                {listings.data.length === 0 ? <Empty text="No listings match this filter." /> : (
                    <div className="rf-table-wrap mt-3">
                        <table className="rf-table">
                            <thead><tr>
                                <th className="rf-th">Listing</th><th className="rf-th">Seller</th><th className="rf-th">Price</th>
                                <th className="rf-th">Status</th><th className="rf-th">Fees</th><th className="rf-th">Listed / expires</th>
                                {isSuperadmin && <th className="rf-th">Moderation</th>}
                            </tr></thead>
                            <tbody>
                                {listings.data.map((l) => (
                                    <tr key={l.id}>
                                        <td className="rf-td">
                                            <span className="flex min-w-0 items-center gap-3">
                                                {l.photo_url && <img src={l.photo_url} alt="" className="h-11 w-16 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />}
                                                <span className="min-w-0">
                                                    <Link href={`/buy/${l.id}`} className="block max-w-64 truncate font-bold text-slate-900 hover:text-blue-700">{l.title}</Link>
                                                    <span className="text-xs font-semibold text-slate-400">{l.vehicle_type === 'car' ? 'Car' : 'Bike'} · {l.year} · {l.city}{l.featured ? ' · Featured' : ''}</span>
                                                </span>
                                            </span>
                                        </td>
                                        <td className="rf-td font-semibold text-slate-700">{l.seller?.name ?? '—'}</td>
                                        <td className="rf-td font-black text-blue-700">{inr(l.expected_price)}</td>
                                        <td className="rf-td"><span className="flex flex-wrap gap-1.5"><Badge value={l.status} />{l.featured && <Badge value="featured" />}</span></td>
                                        <td className="rf-td text-[13px] font-semibold text-slate-600">
                                            <span className="block">Listing {l.listing_fee ? inr(l.listing_fee) : '—'} {l.listing_fee_paid ? '· paid' : ''}</span>
                                            <span className="block">Featured {l.featured_fee ? inr(l.featured_fee) : '—'} {l.featured_fee_paid ? '· paid' : ''}</span>
                                        </td>
                                        <td className="rf-td whitespace-nowrap text-[13px] font-semibold text-slate-600">
                                            <span className="block">{fmtDate(l.created_at)}</span>
                                            <span className="block text-slate-400">exp. {fmtDate(l.expires_at)}</span>
                                        </td>
                                        {isSuperadmin && (
                                            <td className="rf-td">
                                                <span className="flex flex-wrap gap-1.5">
                                                    {l.status === 'pending_approval' && (
                                                        <>
                                                            <button onClick={() => act(`/admin/marketplace/listings/${l.id}/approve`)} className="rf-btn bg-emerald-600 !px-3 !py-1.5 text-white hover:bg-emerald-500"><Check className="h-3.5 w-3.5" /> Approve</button>
                                                            <button onClick={() => { setRejecting(rejecting === l.id ? null : l.id); setReason(''); }} className="rf-btn rf-btn-danger !px-3 !py-1.5"><X className="h-3.5 w-3.5" /> Reject</button>
                                                        </>
                                                    )}
                                                    <button onClick={() => act(`/admin/marketplace/listings/${l.id}/feature`)} className="rf-btn rf-btn-ghost !px-3 !py-1.5">
                                                        <Sparkles className="h-3.5 w-3.5 text-amber-500" /> {l.featured ? 'Unfeature' : 'Feature'}
                                                    </button>
                                                    {!l.listing_fee_paid && (
                                                        <button onClick={() => act(`/admin/marketplace/listings/${l.id}/fee`, { type: 'listing' })} className="rf-btn rf-btn-ghost !px-3 !py-1.5">Listing fee paid</button>
                                                    )}
                                                    {l.featured && !l.featured_fee_paid && (
                                                        <button onClick={() => act(`/admin/marketplace/listings/${l.id}/fee`, { type: 'featured' })} className="rf-btn rf-btn-ghost !px-3 !py-1.5">Featured fee paid</button>
                                                    )}
                                                    <Link href={`/buy/${l.id}`} className="rf-btn rf-btn-ghost !px-3 !py-1.5"><Eye className="h-3.5 w-3.5" /> View</Link>
                                                </span>
                                                {rejecting === l.id && (
                                                    <span className="mt-2 flex min-w-64 gap-1.5">
                                                        <input className="rf-input !py-1.5" placeholder="Rejection reason…" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                                                        <button disabled={!reason.trim()} onClick={() => { act(`/admin/marketplace/listings/${l.id}/reject`, { reason }); setRejecting(null); }}
                                                            className="rf-btn shrink-0 bg-red-600 !px-3 !py-1.5 text-white hover:bg-red-500 disabled:opacity-50">Reject</button>
                                                    </span>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination paginator={listings} label="listings" />
            </div>

            <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
                <div className="rf-card overflow-hidden">
                    <h2 className="flex items-center gap-2 px-5 pt-5 text-lg font-black text-[#00285E]"><Flag className="h-5 w-5 text-red-500" /> Reports</h2>
                    {reports.length === 0 ? <Empty text="No reports — the marketplace is clean." /> : (
                        <ul className="divide-y divide-slate-100 px-5 py-2">
                            {reports.map((r) => (
                                <li key={r.id} className="py-3.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge value={r.reason} /><Badge value={r.status} />
                                        <span className="ml-auto text-xs font-bold text-slate-400">{fmtDateTime(r.created_at)}</span>
                                    </div>
                                    <p className="mt-1.5 text-sm font-bold text-slate-800">
                                        {r.listing?.id ? <Link href={`/buy/${r.listing.id}`} className="hover:text-blue-700">{r.listing.title}</Link> : (r.listing_title ?? 'Listing')}
                                        <span className="font-semibold text-slate-500"> · reported by {r.reporter?.name ?? r.reporter_name ?? 'a user'}</span>
                                    </p>
                                    {r.details && <p className="mt-0.5 text-sm font-medium leading-relaxed text-slate-500">{r.details}</p>}
                                    {isSuperadmin && r.status === 'open' && (
                                        <button onClick={() => act(`/admin/marketplace/reports/${r.id}/resolve`, {}, 'Mark this report as resolved?')}
                                            className="rf-btn mt-2 bg-emerald-600 !px-3.5 !py-1.5 text-white hover:bg-emerald-500"><Check className="h-3.5 w-3.5" /> Resolve</button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="space-y-5">
                    <div className="rf-card overflow-hidden">
                        <h2 className="px-5 pt-5 text-lg font-black text-[#00285E]">Recent deals</h2>
                        {deals.length === 0 ? <Empty text="No deals yet — accepted offers will show here." /> : (
                            <ul className="divide-y divide-slate-100 px-5 py-2">
                                {deals.map((d) => (
                                    <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                                        <span className="min-w-0 flex-1">
                                            <b className="block truncate text-sm text-slate-900">{d.listing?.title ?? d.listing_title ?? `Deal #${d.id}`}</b>
                                            <span className="text-xs font-semibold text-slate-400">{d.buyer?.name ?? 'Buyer'} ← {d.seller?.name ?? 'Seller'} · {fmtDate(d.created_at)}</span>
                                        </span>
                                        <span className="font-black text-blue-700">{inr(d.final_price)}</span>
                                        <Badge value={d.status} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {isSuperadmin && (
                        <form onSubmit={(e) => { e.preventDefault(); settingsForm.post('/admin/marketplace/settings', { preserveScroll: true }); }} className="rf-card p-5">
                            <h2 className="flex items-center gap-2 text-lg font-black text-[#00285E]"><Settings2 className="h-5 w-5 text-blue-600" /> Marketplace settings</h2>
                            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200">
                                <input type="checkbox" className="h-5 w-5 accent-[#0047ab]" checked={settingsForm.data.marketplace_auto_approve}
                                    onChange={(e) => settingsForm.setData('marketplace_auto_approve', e.target.checked)} />
                                <span className="text-sm"><b className="block text-slate-900">Auto-approve listings</b>
                                    <span className="font-medium text-slate-500">New listings go live instantly instead of waiting for moderation.</span></span>
                            </label>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                {([
                                    ['marketplace_listing_days', 'Listing validity (days)'],
                                    ['marketplace_listing_fee', 'Listing fee (₹)'],
                                    ['marketplace_featured_fee', 'Featured fee (₹)'],
                                    ['marketplace_commission_percent', 'Commission (%)'],
                                ] as const).map(([key, label]) => (
                                    <label key={key} className="block"><span className="rf-label">{label}</span>
                                        <input type="number" min="0" step="any" className="rf-input" value={settingsForm.data[key]}
                                            onChange={(e) => settingsForm.setData(key, e.target.value)} />
                                        {settingsForm.errors[key] && <span className="rf-error">{settingsForm.errors[key]}</span>}</label>
                                ))}
                            </div>
                            <button disabled={settingsForm.processing} className="rf-btn rf-btn-han mt-5 w-full sm:w-auto">Save settings</button>
                        </form>
                    )}
                </div>
            </div>
        </PanelLayout>
    );
}
