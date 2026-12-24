import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle, BatteryMedium, BellRing, ExternalLink, Gauge, LocateFixed, Power,
    RefreshCw, Search, ShieldAlert, Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { GpsMap, MapLegend, stateColor, stateLabel } from '@/components/gps-map';
import { Badge, Empty, PageHead, VehicleBadge } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { FleetBike, GpsAlertRow } from '@/types';

export default function FleetMap({ base, fleet: initialFleet, simulated, config, alerts, canSimulate, city: initialCity }: {
    base: string; fleet: FleetBike[]; simulated: boolean;
    config: { provider_name?: string; overspeed_kmh?: number; offline_minutes?: number };
    alerts: GpsAlertRow[]; canSimulate: boolean; city?: string | null;
}) {
    const [fleet, setFleet] = useState(initialFleet);
    const [live, setLive] = useState(true);
    const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
    const cities = useMemo(() => [...new Set(fleet.map((f) => f.store?.city).filter(Boolean))] as string[], [fleet]);
    const [city, setCity] = useState<string>(initialCity && cities.includes(initialCity) ? initialCity : (cities[0] ?? 'All'));
    const [stateFilter, setStateFilter] = useState('all');
    const [vehicleFilter, setVehicleFilter] = useState('all');
    const [q, setQ] = useState('');
    const [selectedId, setSelectedId] = useState<number | null>(null);

    // Auto-refresh polling (30s) while live.
    useEffect(() => {
        if (!live) return;
        const tick = () => fetch(`${base}/gps/fleet-data`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then((d) => { setFleet(d.fleet); setUpdatedAt(new Date()); })
            .catch(() => {});
        const t = setInterval(tick, 30000);
        return () => clearInterval(t);
    }, [live, base]);

    const inCity = fleet.filter((f) => city === 'All' || f.store?.city === city);
    const visible = inCity.filter((f) =>
        (vehicleFilter === 'all' || (f.vehicle_type ?? 'bike') === vehicleFilter) &&
        (stateFilter === 'all' || f.state === stateFilter) &&
        (!q || `${f.name} ${f.registration_number} ${f.gps_device_id ?? ''}`.toLowerCase().includes(q.toLowerCase())));
    const markers = visible.filter((f) => f.location).map((f) => ({
        id: f.id, label: f.name, sub: `${f.registration_number} · ${stateLabel[f.state] ?? f.state}`,
        lat: f.location!.latitude, lng: f.location!.longitude, state: f.state, immobilised: f.is_immobilised,
    }));
    const selected = fleet.find((f) => f.id === selectedId) ?? visible.find((f) => f.state === 'overdue') ?? visible[0];
    const store = inCity.find((f) => f.store?.latitude != null)?.store;
    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        inCity.forEach((f) => { c[f.state] = (c[f.state] ?? 0) + 1; });
        return c;
    }, [inCity]);

    return (
        <PanelLayout>
            <Head title="GPS Fleet Map" />
            <PageHead title="GPS fleet map"
                subtitle={simulated
                    ? 'Demo simulation — connect a real GPS provider in Platform Settings for live device data.'
                    : `Live from ${config.provider_name || 'your GPS provider'} · overspeed limit ${config.overspeed_kmh} km/h · offline after ${config.offline_minutes} min.`}
                action={
                    <div className="flex flex-wrap gap-2">
                        {canSimulate && (
                            <button onClick={() => router.post(`${base}/gps/simulate`, {}, { preserveScroll: true })}
                                className="rf-btn rf-btn-ghost"><Zap className="h-4 w-4" /> Simulator tick</button>
                        )}
                        <button onClick={() => setLive(!live)} className={`rf-btn ${live ? 'rf-btn-han' : 'rf-btn-ghost'}`}>
                            <span className={`h-2 w-2 rounded-full ${live ? 'rfx-live-dot bg-emerald-300' : 'bg-slate-400'}`} />
                            {live ? 'Live · auto-refresh 30s' : 'Paused'}
                        </button>
                        <Link href={`${base}/gps/alerts`} className="rf-btn rf-btn-ghost"><BellRing className="h-4 w-4" /> Alerts{alerts.length ? ` (${alerts.length} open)` : ''}</Link>
                    </div>
                } />

            {simulated && (
                <p className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span><b>Simulation mode:</b> locations below are generated demo movement around your stores (Pune / Bengaluru / Hyderabad), not real devices.
                    Add your provider in {base === '/admin' ? <Link href="/admin/settings" className="font-extrabold underline">Platform Settings → GPS</Link> : 'Platform Settings (superadmin)'} to go live.</span>
                </p>
            )}

            <div className="mb-5 flex flex-wrap items-center gap-2">
                {[...cities, 'All'].map((c) => (
                    <button key={c} onClick={() => { setCity(c); setSelectedId(null); }}
                        className={`rfx-chip ${city === c ? 'bg-[#001233] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                        {c === 'All' ? 'All cities' : c} · {c === 'All' ? fleet.length : fleet.filter((f) => f.store?.city === c).length}
                    </button>
                ))}
                <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                {['all', 'available', 'on_trip', 'overdue', 'offline'].map((s) => (
                    <button key={s} onClick={() => setStateFilter(s)}
                        className={`rfx-chip !px-3.5 !py-1.5 !text-[13px] ${stateFilter === s ? 'bg-[#0047ab] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>
                        {s === 'all' ? `All (${inCity.length})` : `${stateLabel[s]} (${counts[s] ?? 0})`}
                    </button>
                ))}
                {[['all','Bikes + cars'],['bike','Bikes'],['car','Cars']].map(([v,label]) => (
                    <button key={v} onClick={() => setVehicleFilter(v)}
                        className={`rfx-chip !px-3.5 !py-1.5 !text-[13px] ${vehicleFilter === v ? 'bg-[#001233] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-[#0047ab]'}`}>{label}</button>
                ))}
                <label className="relative block w-full min-w-[220px] flex-1 sm:max-w-xs xl:ml-auto">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vehicle / reg / device…"
                        className="rf-input !rounded-full !pl-10" />
                </label>
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_.85fr]">
                <div>
                    <GpsMap markers={markers} height={540}
                        centre={store?.latitude != null ? { lat: store.latitude, lng: store.longitude!, label: store.name } : null}
                        geofenceKm={city !== 'All' ? store?.geofence_radius_km : null}
                        selectedId={selected?.id ?? null}
                        onSelect={(id) => setSelectedId(id)} />
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <MapLegend states={['available', 'on_trip', 'overdue', 'offline', 'maintenance']} />
                        <p className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                            <RefreshCw className="h-3.5 w-3.5" />
                            {updatedAt ? `Updated ${updatedAt.toLocaleTimeString('en-IN')}` : 'Auto-refreshes every 30 seconds'}
                        </p>
                    </div>

                    {selected && (
                        <div className="rf-card mt-4 flex flex-wrap items-center gap-4 p-5">
                            <img src={selected.image_url} alt="" className="h-16 w-24 rounded-xl object-cover" />
                            <div className="min-w-[180px] flex-1">
                                <p className="flex flex-wrap items-center gap-2 text-lg font-black tracking-tight">
                                    <VehicleBadge type={selected.vehicle_type} /> {selected.name}
                                    <span className="rf-badge text-white" style={{ background: stateColor[selected.state] }}>{stateLabel[selected.state]}</span>
                                    {selected.is_immobilised && <span className="rf-badge bg-violet-100 text-violet-800"><ShieldAlert className="h-3 w-3" /> Immobilised</span>}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-slate-500">
                                    {selected.registration_number} · {selected.store?.name}, {selected.store?.city}
                                    {selected.booking ? ` · ${selected.booking.booking_code} (${selected.booking.customer ?? 'customer'})` : ''}
                                </p>
                                {selected.location ? (
                                    <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-bold text-slate-600">
                                        <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5 text-blue-600" /> {Math.round(selected.location.speed_kmh)} km/h</span>
                                        <span className="flex items-center gap-1"><Power className={`h-3.5 w-3.5 ${selected.location.ignition ? 'text-emerald-500' : 'text-slate-400'}`} /> Ignition {selected.location.ignition ? 'on' : 'off'}</span>
                                        {selected.location.battery_percent != null && <span className="flex items-center gap-1"><BatteryMedium className="h-3.5 w-3.5 text-blue-600" /> {selected.location.battery_percent}%</span>}
                                        <span>Last seen {selected.location.last_seen}</span>
                                    </p>
                                ) : <p className="mt-1.5 text-[13px] font-bold text-slate-400">{selected.gps_device_id ? 'No location received yet' : 'No GPS device fitted'}</p>}
                            </div>
                            <div className="flex flex-col gap-2">
                                <Link href={`${base}/gps/bikes/${selected.id}`} className="rf-btn rf-btn-han"><LocateFixed className="h-4 w-4" /> Track & control</Link>
                                {selected.location && (
                                    <a href={selected.location.map_url} target="_blank" rel="noreferrer" className="rf-btn rf-btn-ghost">
                                        Google Maps <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="space-y-5">
                    <section className="rf-card overflow-hidden">
                        <h2 className="border-b border-slate-100 px-5 py-4 font-black tracking-tight">
                            Fleet in {city === 'All' ? 'all cities' : city} <span className="text-slate-400">· {visible.length}</span>
                        </h2>
                        {visible.length === 0 ? <Empty text="No vehicles match this filter." /> : (
                            <ul className="max-h-[520px] divide-y divide-slate-50 overflow-y-auto">
                                {visible.map((f) => (
                                    <li key={f.id}>
                                        <div role="button" tabIndex={0} onClick={() => setSelectedId(f.id)}
                                            onKeyDown={(e) => { if (e.key === 'Enter') setSelectedId(f.id); }}
                                            className={`flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition hover:bg-blue-50/70 ${selected?.id === f.id ? 'bg-blue-50' : ''}`}>
                                            <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: stateColor[f.state] }} />
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center gap-2 truncate text-sm font-extrabold text-slate-900"><VehicleBadge type={f.vehicle_type} />{f.name}
                                                    {f.is_immobilised && <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-violet-800">Immobilised</span>}
                                                </span>
                                                <span className="block truncate text-xs font-semibold text-slate-500">
                                                    {f.registration_number} · {stateLabel[f.state]}
                                                    {f.location ? ` · ${Math.round(f.location.speed_kmh)} km/h · ${f.location.last_seen}` : f.gps_device_id ? ' · no signal' : ' · no device'}
                                                </span>
                                            </span>
                                            <Link href={`${base}/gps/bikes/${f.id}`} onClick={(e) => e.stopPropagation()}
                                                className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-[#0047ab] hover:bg-blue-100">Track</Link>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="rf-card overflow-hidden">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="font-black tracking-tight">Open GPS alerts</h2>
                            <Link href={`${base}/gps/alerts`} className="text-sm font-extrabold text-[#0047ab] hover:underline">View all</Link>
                        </div>
                        {alerts.length === 0 ? (
                            <p className="px-5 py-6 text-sm font-semibold text-slate-500">No open alerts — geofence, overspeed, offline and overdue alerts will appear here.</p>
                        ) : (
                            <ul className="divide-y divide-slate-50">
                                {alerts.map((a) => (
                                    <li key={a.id} className="px-5 py-3.5">
                                        <p className="flex items-center gap-2"><Badge value={a.type} />
                                            <span className="text-xs font-bold text-slate-400">{new Date(a.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></p>
                                        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-700">{a.message}</p>
                                        {a.map_url && <a href={a.map_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-extrabold text-[#0047ab] hover:underline">Last known location <ExternalLink className="h-3 w-3" /></a>}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
        </PanelLayout>
    );
}
