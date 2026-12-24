import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle, ArrowLeft, BatteryMedium, ExternalLink, Gauge, LocateFixed, Lock,
    Power, Route as RouteIcon, ShieldAlert, Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { GpsMap, MapLegend } from '@/components/gps-map';
import { Badge, Empty, Pagination } from '@/components/rideflow-ui';
import PanelLayout from '@/layouts/panel-layout';
import type { Bike, FleetBike, GpsAlertRow, GpsCommandRow, GpsPoint, Paginator } from '@/types';

interface TripRow { id: number; booking_code: string; status: string; customer?: string | null; starts_at: string; ends_at: string; points: number; is_overdue: boolean }

export default function BikeGps({ base, bike, latest, trail, trips, selectedBooking, route, commands, alerts, canControl, simulated, config }: {
    base: string; bike: Bike & { store?: any }; latest: GpsPoint | null; trail: GpsPoint[];
    trips: TripRow[]; selectedBooking: { id: number; booking_code: string; status: string } | null;
    route: GpsPoint[]; commands: Paginator<GpsCommandRow>; alerts: GpsAlertRow[];
    canControl: boolean; simulated: boolean; config: { provider_name?: string; overspeed_kmh?: number; offline_minutes?: number };
}) {
    const [live, setLive] = useState<FleetBike | null>(null);
    useEffect(() => {
        const tick = () => fetch(`${base}/gps/fleet-data`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then((d) => setLive(d.fleet.find((f: FleetBike) => f.id === bike.id) ?? null))
            .catch(() => {});
        tick();
        const t = setInterval(tick, 20000);
        return () => clearInterval(t);
    }, [base, bike.id]);

    const loc = live?.location ?? (latest ? {
        latitude: Number(latest.latitude), longitude: Number(latest.longitude),
        speed_kmh: Number(latest.speed_kmh), ignition: Boolean(latest.ignition),
        battery_percent: latest.battery_percent, last_seen: 'just now',
        map_url: latest.map_url ?? `https://www.google.com/maps?q=${latest.latitude},${latest.longitude}`,
        recorded_at: latest.recorded_at,
    } : null);
    const speed = loc ? Number(loc.speed_kmh) : 0;
    const moving = speed > 0;
    const immobilised = live ? live.is_immobilised : Boolean(bike.is_immobilised);
    const state = live?.state ?? bike.status;
    const store = bike.store;
    const mapTrail = (route.length > 1 ? route : trail).map((t) => ({ latitude: Number(t.latitude), longitude: Number(t.longitude) }));

    const form = useForm({ command: immobilised ? 'enable' : 'immobilise', reason: '', confirm: false });
    const submitCommand = (command: string) => {
        form.transform((d) => ({ ...d, command }));
        form.post(`${base}/gps/bikes/${bike.id}/command`, {
            preserveScroll: true,
            onSuccess: () => form.reset('reason', 'confirm'),
        });
    };

    return (
        <PanelLayout>
            <Head title={`GPS · ${bike.name}`} />
            <Link href={`${base}/gps`} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0047ab] hover:underline">
                <ArrowLeft className="h-4 w-4" /> Fleet map
            </Link>
            <div className="mb-6 mt-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="flex flex-wrap items-center gap-2.5 text-2xl font-black tracking-tight text-[#00285e] sm:text-3xl">
                        {bike.name}
                        <Badge value={bike.status} />
                        {immobilised && <span className="rf-badge bg-violet-100 text-violet-800"><ShieldAlert className="h-3 w-3" /> Immobilised</span>}
                    </h1>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                        {bike.registration_number} · {store?.name}, {store?.city} · Device {bike.gps_device_id ?? 'not fitted'}
                        {simulated && <span className="ml-2 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">Demo simulation</span>}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link href={`${base}/bikes/${bike.id}`} className="rf-btn rf-btn-ghost">Bike details</Link>
                    {loc && <a href={loc.map_url} target="_blank" rel="noreferrer" className="rf-btn rf-btn-han">Google Maps <ExternalLink className="h-3.5 w-3.5" /></a>}
                </div>
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_.85fr]">
                <div className="space-y-5">
                    {loc ? (
                        <>
                            <GpsMap height={500}
                                markers={[{ id: bike.id, label: bike.name, sub: `${Math.round(speed)} km/h · ${loc.last_seen}`, lat: loc.latitude, lng: loc.longitude, state, immobilised }]}
                                trail={mapTrail}
                                centre={store?.latitude != null ? { lat: Number(store.latitude), lng: Number(store.longitude), label: store.name } : null}
                                geofenceKm={store?.geofence_radius_km}
                                selectedId={bike.id} />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <MapLegend states={['available', 'on_trip', 'overdue', 'offline']} />
                                <p className="text-xs font-bold text-slate-400">
                                    {route.length > 1 ? `Route of trip ${selectedBooking?.booking_code} · ${route.length} points` : `Recent trail · ${trail.length} points`} · auto-refresh 20s
                                </p>
                            </div>
                        </>
                    ) : (
                        <div className="rf-card"><Empty text={bike.gps_device_id ? 'No GPS location received from this device yet.' : 'No GPS device fitted — add a device id in Edit bike to start tracking.'} /></div>
                    )}

                    <section className="rf-card overflow-hidden">
                        <h2 className="flex items-center gap-2 border-b border-slate-100 px-5 py-4 font-black tracking-tight">
                            <RouteIcon className="h-5 w-5 text-blue-600" /> Trip route history
                        </h2>
                        {trips.length === 0 ? <Empty text="No trips yet for this bike." /> : (
                            <ul className="divide-y divide-slate-50">
                                {trips.map((t) => (
                                    <li key={t.id} className={`flex flex-wrap items-center gap-3 px-5 py-3.5 ${selectedBooking?.id === t.id ? 'bg-blue-50/70' : ''}`}>
                                        <div className="min-w-[200px] flex-1">
                                            <p className="text-sm font-extrabold">{t.booking_code} · {t.customer ?? 'Customer'} {t.is_overdue && <span className="text-red-600">· overdue</span>}</p>
                                            <p className="text-xs font-semibold text-slate-500">
                                                {new Date(t.starts_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} → {new Date(t.ends_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {t.points} GPS points
                                            </p>
                                        </div>
                                        <Badge value={t.status} />
                                        <button disabled={t.points === 0}
                                            onClick={() => router.get(`${base}/gps/bikes/${bike.id}`, { booking: t.id }, { preserveScroll: true })}
                                            className="rf-btn rf-btn-ghost !px-3.5 !py-2 disabled:opacity-40">
                                            {selectedBooking?.id === t.id ? 'Route shown' : 'Show route'}
                                        </button>
                                        <Link href={`${base}/bookings/${t.id}`} className="text-sm font-extrabold text-[#0047ab] hover:underline">Booking</Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {route.length > 0 && (
                            <div className="border-t border-slate-100 px-5 py-4">
                                <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-slate-400">Coordinate trail · {selectedBooking?.booking_code}</p>
                                <ol className="mt-2.5 grid gap-1.5 text-[13px] font-semibold text-slate-600 sm:grid-cols-2">
                                    {route.slice(-8).map((p, i) => (
                                        <li key={i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                                            <span>{Number(p.latitude).toFixed(5)}, {Number(p.longitude).toFixed(5)}</span>
                                            <span className="text-slate-400">{Math.round(Number(p.speed_kmh))} km/h · {new Date(p.recorded_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}
                    </section>
                </div>

                <div className="space-y-5">
                    <section className="rf-han-gradient rounded-2xl p-6 text-white">
                        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-300">
                            <span className="rfx-live-dot h-2 w-2 rounded-full bg-emerald-400" /> Live status
                        </p>
                        {loc ? (
                            <>
                                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                                    <div className="rounded-2xl bg-white/10 px-2 py-3 ring-1 ring-white/15">
                                        <Gauge className="mx-auto h-5 w-5 text-blue-300" />
                                        <p className="mt-1 text-xl font-black">{Math.round(speed)}<span className="text-xs font-bold text-blue-200"> km/h</span></p>
                                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">Speed</p>
                                    </div>
                                    <div className="rounded-2xl bg-white/10 px-2 py-3 ring-1 ring-white/15">
                                        <Power className={`mx-auto h-5 w-5 ${loc.ignition ? 'text-emerald-400' : 'text-slate-400'}`} />
                                        <p className="mt-1 text-xl font-black">{loc.ignition ? 'On' : 'Off'}</p>
                                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">Ignition</p>
                                    </div>
                                    <div className="rounded-2xl bg-white/10 px-2 py-3 ring-1 ring-white/15">
                                        <BatteryMedium className="mx-auto h-5 w-5 text-blue-300" />
                                        <p className="mt-1 text-xl font-black">{loc.battery_percent ?? '—'}{loc.battery_percent != null && <span className="text-xs font-bold text-blue-200">%</span>}</p>
                                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">Device battery</p>
                                    </div>
                                </div>
                                <dl className="mt-4 space-y-1.5 text-sm font-semibold text-blue-100">
                                    <div className="flex justify-between"><dt>Last seen</dt><dd className="font-extrabold text-white">{loc.last_seen}</dd></div>
                                    <div className="flex justify-between"><dt>Coordinates</dt><dd className="font-extrabold text-white">{loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}</dd></div>
                                    <div className="flex justify-between"><dt>Engine</dt><dd className={`font-extrabold ${immobilised ? 'text-violet-300' : 'text-emerald-300'}`}>{immobilised ? 'Immobilised (cut-off)' : 'Enabled'}</dd></div>
                                </dl>
                            </>
                        ) : <p className="mt-3 text-sm font-semibold text-blue-100">Waiting for the first device update…</p>}
                    </section>

                    <section className="rf-card p-6">
                        <h2 className="flex items-center gap-2 font-black tracking-tight">
                            {immobilised ? <Unlock className="h-5 w-5 text-emerald-600" /> : <Lock className="h-5 w-5 text-violet-600" />}
                            Bike on / off control
                        </h2>
                        {!bike.gps_device_id ? (
                            <p className="mt-2 text-sm font-semibold text-slate-500">Fit a GPS device and save its device id on the bike to enable remote on/off.</p>
                        ) : !canControl ? (
                            <p className="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
                                View only — only the superadmin or the owning vendor can switch this bike on/off.
                            </p>
                        ) : (
                            <form onSubmit={(e) => e.preventDefault()} className="mt-3 space-y-3">
                                {moving && !immobilised && (
                                    <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-800 ring-1 ring-red-200">
                                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                        Bike is moving at {Math.round(speed)} km/h — immobilise is safety-blocked until it stops.
                                    </p>
                                )}
                                <label className="block">
                                    <span className="rf-label">Reason (required, audit-logged)</span>
                                    <input value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)}
                                        className="rf-input" placeholder={immobilised ? 'e.g. Customer returned, re-enable bike' : 'e.g. Overdue trip, theft suspected'} />
                                    {form.errors.reason && <span className="rf-error">{form.errors.reason}</span>}
                                </label>
                                <label className="flex items-start gap-2.5 text-sm font-semibold text-slate-600">
                                    <input type="checkbox" checked={form.data.confirm} onChange={(e) => form.setData('confirm', e.target.checked)}
                                        className="mt-0.5 h-4 w-4 accent-[#0047ab]" />
                                    I confirm this command{simulated ? ' (simulator — no real device will be affected)' : ` will be sent to device ${bike.gps_device_id}`}.
                                </label>
                                {form.errors.confirm && <span className="rf-error">{form.errors.confirm}</span>}
                                {immobilised ? (
                                    <button disabled={form.processing} onClick={() => submitCommand('enable')}
                                        className="rf-btn w-full bg-emerald-600 !py-3 text-white shadow-[0_10px_24px_-10px_rgba(5,150,105,.8)] hover:bg-emerald-500">
                                        <Unlock className="h-4 w-4" /> Enable bike (allow start)
                                    </button>
                                ) : (
                                    <button disabled={form.processing || moving} onClick={() => submitCommand('immobilise')}
                                        className="rf-btn w-full bg-violet-600 !py-3 text-white shadow-[0_10px_24px_-10px_rgba(124,58,237,.8)] hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40">
                                        <Lock className="h-4 w-4" /> Immobilise bike (engine cut-off)
                                    </button>
                                )}
                                <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-slate-400">
                                    <LocateFixed className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                    Safety guard: the server refuses immobilise while speed &gt; 0. Every attempt is written to the command log below.
                                </p>
                            </form>
                        )}
                    </section>

                    {alerts.length > 0 && (
                        <section className="rf-card overflow-hidden">
                            <h2 className="border-b border-slate-100 px-5 py-4 font-black tracking-tight">Recent alerts for this bike</h2>
                            <ul className="divide-y divide-slate-50">
                                {alerts.map((a) => (
                                    <li key={a.id} className="px-5 py-3.5">
                                        <p className="flex items-center gap-2"><Badge value={a.type} />
                                            {a.acknowledged_at && <span className="text-xs font-bold text-emerald-600">Acknowledged</span>}</p>
                                        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-700">{a.message}</p>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>

            <section className="rf-card mt-5 overflow-hidden">
                <h2 className="border-b border-slate-100 px-5 py-4 font-black tracking-tight">Command log <span className="text-slate-400">· audit trail</span></h2>
                {commands.data.length === 0 ? <Empty text="No on/off commands sent for this bike yet." /> : (
                    <div className="rf-table-wrap">
                        <table className="rf-table">
                            <thead><tr>
                                <th className="rf-th">When</th><th className="rf-th">Command</th><th className="rf-th">By</th>
                                <th className="rf-th">Reason</th><th className="rf-th">Speed</th><th className="rf-th">Result</th><th className="rf-th">Provider response</th>
                            </tr></thead>
                            <tbody>
                                {commands.data.map((cmd) => (
                                    <tr key={cmd.id}>
                                        <td className="rf-td whitespace-nowrap font-semibold">{new Date(cmd.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
                                        <td className="rf-td"><Badge value={cmd.command} /></td>
                                        <td className="rf-td font-semibold">{cmd.requester?.name ?? '—'}<span className="block text-xs text-slate-400">{cmd.requester?.role?.replace('_', ' ')}</span></td>
                                        <td className="rf-td max-w-[260px]">{cmd.reason}</td>
                                        <td className="rf-td font-semibold">{cmd.speed_at_command != null ? `${Math.round(Number(cmd.speed_at_command))} km/h` : '—'}</td>
                                        <td className="rf-td"><Badge value={cmd.status} /></td>
                                        <td className="rf-td max-w-[340px] text-[13px] text-slate-500">{cmd.provider_response}<span className="block text-xs font-bold text-slate-400">{cmd.provider}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination paginator={commands} label="commands" />
            </section>
        </PanelLayout>
    );
}
