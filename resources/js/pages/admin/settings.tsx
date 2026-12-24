import { Head, Link, useForm } from '@inertiajs/react';
import { Radar, ShieldCheck } from 'lucide-react';
import { Field, PageHead } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';

export default function Settings({ settings, gps }: {
    settings: Record<string, string>;
    gps?: { has_api_key: boolean; has_webhook_secret: boolean; webhook_url: string };
}) {
    const form = useForm({
        site_name: settings.site_name, support_email: settings.support_email, support_phone: settings.support_phone,
        max_booking_days: settings.max_booking_days, currency: settings.currency,
        cancel_free_hours: settings.cancel_free_hours ?? '24', cancel_charge_percent: settings.cancel_charge_percent ?? '20',
        booking_buffer_minutes: settings.booking_buffer_minutes ?? '60', extra_hour_grace_minutes: settings.extra_hour_grace_minutes ?? '30',
        early_return_refund_percent: settings.early_return_refund_percent ?? '0', commission_percent: settings.commission_percent ?? '10',
        gps_provider_name: settings.gps_provider_name ?? '', gps_api_base_url: settings.gps_api_base_url ?? '',
        gps_simulator_mode: settings.gps_simulator_mode ?? '1', gps_overspeed_kmh: settings.gps_overspeed_kmh ?? '80',
        gps_offline_minutes: settings.gps_offline_minutes ?? '60',
        gps_customer_location_visible: settings.gps_customer_location_visible ?? '1',
        gps_api_key: '', gps_webhook_secret: '', gps_clear_api_key: false, gps_clear_webhook_secret: false,
    });
    const toggle = (key: 'gps_simulator_mode' | 'gps_customer_location_visible', label: string, hint: string) => (
        <label className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-100">
            <input type="checkbox" checked={form.data[key] === '1'}
                onChange={(e) => form.setData(key, e.target.checked ? '1' : '0')}
                className="mt-0.5 h-4 w-4 accent-[#0047ab]" />
            <span><b className="block text-sm">{label}</b><span className="text-[13px] font-semibold text-slate-500">{hint}</span></span>
        </label>
    );
    return (
        <PanelLayout>
            <Head title="Platform Settings" />
            <PageHead title="Platform settings" subtitle="Shown across the public portal and panels." />
            <form onSubmit={(e) => { e.preventDefault(); form.put('/admin/settings', { preserveScroll: true }); }} className="space-y-5">
                <section className="rf-card w-full p-6">
                    <h2 className="mb-4 font-black tracking-tight">General & booking policy</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <Field label="Site name" error={form.errors.site_name}><input required value={form.data.site_name} onChange={(e) => form.setData('site_name', e.target.value)} className="rf-input" /></Field>
                        <Field label="Currency" error={form.errors.currency}><input required maxLength={3} value={form.data.currency} onChange={(e) => form.setData('currency', e.target.value.toUpperCase())} className="rf-input" /></Field>
                        <Field label="Support email" error={form.errors.support_email}><input type="email" required value={form.data.support_email} onChange={(e) => form.setData('support_email', e.target.value)} className="rf-input" /></Field>
                        <Field label="Support phone" error={form.errors.support_phone}><input value={form.data.support_phone} onChange={(e) => form.setData('support_phone', e.target.value)} className="rf-input" /></Field>
                        <Field label="Max booking duration (days)" error={form.errors.max_booking_days}><input type="number" min={1} max={90} required value={form.data.max_booking_days} onChange={(e) => form.setData('max_booking_days', e.target.value)} className="rf-input" /></Field>
                        <Field label="Free cancellation before pickup (hours)" error={form.errors.cancel_free_hours}><input type="number" min={0} max={720} required value={form.data.cancel_free_hours} onChange={(e) => form.setData('cancel_free_hours', e.target.value)} className="rf-input" /></Field>
                        <Field label="Late cancellation charge (% of rent)" error={form.errors.cancel_charge_percent}><input type="number" min={0} max={100} required value={form.data.cancel_charge_percent} onChange={(e) => form.setData('cancel_charge_percent', e.target.value)} className="rf-input" /></Field>
                        <Field label="Turnaround buffer between bookings (minutes)" error={form.errors.booking_buffer_minutes}><input type="number" min={0} max={1440} required value={form.data.booking_buffer_minutes} onChange={(e) => form.setData('booking_buffer_minutes', e.target.value)} className="rf-input" /></Field>
                        <Field label="Extra-hours grace after return time (minutes)" error={form.errors.extra_hour_grace_minutes}><input type="number" min={0} max={1440} required value={form.data.extra_hour_grace_minutes} onChange={(e) => form.setData('extra_hour_grace_minutes', e.target.value)} className="rf-input" /></Field>
                        <Field label="Early-return refund (% of unused hours, 0 = none)" error={form.errors.early_return_refund_percent}><input type="number" min={0} max={100} required value={form.data.early_return_refund_percent} onChange={(e) => form.setData('early_return_refund_percent', e.target.value)} className="rf-input" /></Field>
                        <Field label="Global platform commission (% of vendor gross)" error={form.errors.commission_percent}><input type="number" min={0} max={100} step="0.5" required value={form.data.commission_percent} onChange={(e) => form.setData('commission_percent', e.target.value)} className="rf-input" /></Field>
                    </div>
                    <p className="mt-4 text-xs font-semibold text-slate-400">Bookings are capped at this many days (default 30 = 1 month). Cancellation policy and turnaround buffer apply to every booking.</p>
                </section>

                <section className="rf-card w-full p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="flex items-center gap-2 font-black tracking-tight"><Radar className="h-5 w-5 text-blue-600" /> GPS provider & tracking</h2>
                        <Link href="/admin/gps" className="rf-btn rf-btn-ghost !py-2">Open fleet map</Link>
                    </div>
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">
                        Connect any GPS provider that can POST location updates to our webhook and accept immobilise/enable
                        commands over REST. Until then, simulator mode generates clearly-labelled demo movement.
                        Full integration guide is in the README.
                    </p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <Field label="Provider name" error={form.errors.gps_provider_name}>
                            <input value={form.data.gps_provider_name} onChange={(e) => form.setData('gps_provider_name', e.target.value)} className="rf-input" placeholder="e.g. AcmeTrack" />
                        </Field>
                        <Field label="Provider API base URL (commands)" error={form.errors.gps_api_base_url}>
                            <input value={form.data.gps_api_base_url} onChange={(e) => form.setData('gps_api_base_url', e.target.value)} className="rf-input" placeholder="https://api.provider.example/v1" />
                        </Field>
                        <Field label="Overspeed alert threshold (km/h)" error={form.errors.gps_overspeed_kmh}>
                            <input type="number" min={10} max={300} value={form.data.gps_overspeed_kmh} onChange={(e) => form.setData('gps_overspeed_kmh', e.target.value)} className="rf-input" />
                        </Field>
                        <Field label={`Provider API key ${gps?.has_api_key ? '(saved — blank keeps it)' : ''}`} error={form.errors.gps_api_key}>
                            <input type="password" autoComplete="new-password" value={form.data.gps_api_key}
                                onChange={(e) => form.setData('gps_api_key', e.target.value)} className="rf-input"
                                placeholder={gps?.has_api_key ? '•••••••• (stored encrypted)' : 'Paste API key'} />
                        </Field>
                        <Field label={`Webhook secret ${gps?.has_webhook_secret ? '(saved — blank keeps it)' : ''}`} error={form.errors.gps_webhook_secret}>
                            <input type="password" autoComplete="new-password" value={form.data.gps_webhook_secret}
                                onChange={(e) => form.setData('gps_webhook_secret', e.target.value)} className="rf-input"
                                placeholder={gps?.has_webhook_secret ? '•••••••• (stored encrypted)' : 'Shared secret for HMAC signature'} />
                        </Field>
                        <Field label="Device offline after (minutes)" error={form.errors.gps_offline_minutes}>
                            <input type="number" min={5} max={10080} value={form.data.gps_offline_minutes} onChange={(e) => form.setData('gps_offline_minutes', e.target.value)} className="rf-input" />
                        </Field>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {toggle('gps_simulator_mode', 'Simulator mode (demo movement)', 'On = generated Pune/Bengaluru/Hyderabad demo locations, labelled as simulation everywhere. Turn off once a real provider is connected.')}
                        {toggle('gps_customer_location_visible', 'Customer can see own bike location', 'During an active trip, the customer sees their bike live on the booking page (view only, no controls).')}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-slate-600">
                        {gps?.has_api_key && (
                            <label className="flex items-center gap-2"><input type="checkbox" checked={form.data.gps_clear_api_key}
                                onChange={(e) => form.setData('gps_clear_api_key', e.target.checked)} className="h-4 w-4 accent-red-600" /> Remove saved API key</label>
                        )}
                        {gps?.has_webhook_secret && (
                            <label className="flex items-center gap-2"><input type="checkbox" checked={form.data.gps_clear_webhook_secret}
                                onChange={(e) => form.setData('gps_clear_webhook_secret', e.target.checked)} className="h-4 w-4 accent-red-600" /> Remove saved webhook secret</label>
                        )}
                    </div>
                    <div className="mt-5 rounded-2xl bg-blue-50 px-5 py-4 text-sm font-semibold leading-relaxed text-blue-950 ring-1 ring-blue-100">
                        <p className="flex items-center gap-2 font-extrabold"><ShieldCheck className="h-4 w-4 text-[#0047ab]" /> Provider webhook endpoint</p>
                        <p className="mt-1.5 break-all font-mono text-[13px]">POST {gps?.webhook_url}</p>
                        <p className="mt-1.5 text-blue-900/80">
                            Header <span className="font-mono">X-RideFlow-Signature: HMAC-SHA256(raw body, webhook secret)</span> ·
                            Body <span className="font-mono">{'{"device_id","latitude","longitude","speed_kmh","ignition","battery_percent","timestamp"}'}</span> ·
                            Commands are POSTed to <span className="font-mono">{'{API base URL}'}/commands</span> with your API key as a Bearer token.
                            Map each bike by saving its device id in Edit bike. Geofence radius is per store (default 25 km).
                        </p>
                    </div>
                </section>

                <button disabled={form.processing} className="rf-btn rf-btn-han !px-7 !py-3">Save settings</button>
            </form>
        </PanelLayout>
    );
}
