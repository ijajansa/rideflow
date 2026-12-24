import { useMemo } from 'react';

/**
 * Self-contained fleet map (no external tiles/CDN — renders anywhere, incl.
 * offline preview). Plots real lat/lng coordinates, geofence radius and trip
 * trails on a cartographic SVG canvas; each bike also links out to Google Maps.
 */
export interface MapMarker {
    id: number; label: string; sub?: string; lat: number; lng: number;
    state: string; immobilised?: boolean;
}
export interface MapTrailPoint { latitude: number; longitude: number }

export const stateColor: Record<string, string> = {
    available: '#10b981', on_trip: '#2e86ff', overdue: '#ef4444',
    offline: '#94a3b8', maintenance: '#f59e0b', inactive: '#64748b', no_device: '#64748b',
};
export const stateLabel: Record<string, string> = {
    available: 'Available', on_trip: 'On trip', overdue: 'Overdue',
    offline: 'GPS offline', maintenance: 'Maintenance', inactive: 'Inactive', no_device: 'No GPS device',
};

export function GpsMap({ markers, trail = [], centre, geofenceKm, selectedId, onSelect, height = 460 }: {
    markers: MapMarker[]; trail?: MapTrailPoint[];
    centre?: { lat: number; lng: number; label: string } | null;
    geofenceKm?: number | null;
    selectedId?: number | null; onSelect?: (id: number) => void; height?: number;
}) {
    const W = 1000, H = 620;
    const proj = useMemo(() => {
        const pts = [
            ...markers.map((m) => [m.lat, m.lng] as const),
            ...trail.map((t) => [t.latitude, t.longitude] as const),
            ...(centre ? [[centre.lat, centre.lng] as const] : []),
        ];
        if (pts.length === 0) pts.push([18.5362, 73.8939]);
        let minLat = Math.min(...pts.map((p) => p[0])), maxLat = Math.max(...pts.map((p) => p[0]));
        let minLng = Math.min(...pts.map((p) => p[1])), maxLng = Math.max(...pts.map((p) => p[1]));
        // Minimum span so a single parked bike still gets a readable map.
        const minSpan = 0.045;
        if (maxLat - minLat < minSpan) { const c = (maxLat + minLat) / 2; minLat = c - minSpan / 2; maxLat = c + minSpan / 2; }
        if (maxLng - minLng < minSpan) { const c = (maxLng + minLng) / 2; minLng = c - minSpan / 2; maxLng = c + minSpan / 2; }
        const padLat = (maxLat - minLat) * 0.14, padLng = (maxLng - minLng) * 0.14;
        minLat -= padLat; maxLat += padLat; minLng -= padLng; maxLng += padLng;
        const meanLat = (minLat + maxLat) / 2;
        const kx = Math.cos((meanLat * Math.PI) / 180);
        const spanX = (maxLng - minLng) * kx, spanY = maxLat - minLat;
        const scale = Math.min(W / spanX, H / spanY);
        const ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
        return {
            x: (lng: number) => ox + (lng - minLng) * kx * scale,
            y: (lat: number) => H - (oy + (lat - minLat) * scale),
            kmToPx: (km: number) => (km / 111.32) * scale,
            pxToKm: (px: number) => (px / scale) * 111.32,
            minLat, maxLat, minLng, maxLng,
        };
    }, [markers, trail, centre]);

    const trailPath = trail.map((t, i) => `${i === 0 ? 'M' : 'L'}${proj.x(t.longitude).toFixed(1)},${proj.y(t.latitude).toFixed(1)}`).join(' ');
    const gridLines = Array.from({ length: 9 }, (_, i) => i + 1);
    const scaleKm = proj.pxToKm(120);
    const scaleLabel = scaleKm >= 10 ? `${Math.round(scaleKm)} km` : scaleKm >= 1 ? `${scaleKm.toFixed(1)} km` : `${Math.round(scaleKm * 1000)} m`;

    return (
        <div className="relative overflow-hidden rounded-[20px] ring-1 ring-[#00285e]/20" style={{ height, background: 'linear-gradient(135deg,#0a2547,#001f4d 55%,#001233)' }}>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="h-full w-full" role="img" aria-label="Fleet map">
                <defs>
                    <linearGradient id="rf-map-bg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#0a2547" /><stop offset=".55" stopColor="#001f4d" /><stop offset="1" stopColor="#001233" />
                    </linearGradient>
                    <linearGradient id="rf-trail" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#7fb0e6" /><stop offset="1" stopColor="#2e86ff" />
                    </linearGradient>
                    <radialGradient id="rf-glow"><stop offset="0" stopColor="#2e86ff" stopOpacity=".35" /><stop offset="1" stopColor="#2e86ff" stopOpacity="0" /></radialGradient>
                </defs>
                <rect width={W} height={H} fill="url(#rf-map-bg)" />
                {gridLines.map((i) => (
                    <g key={i} stroke="#ffffff" strokeOpacity=".055">
                        <line x1={(W / 10) * i} y1="0" x2={(W / 10) * i} y2={H} />
                        <line x1="0" y1={(H / 10) * i} x2={W} y2={(H / 10) * i} />
                    </g>
                ))}
                {/* soft landmass blobs for cartographic depth */}
                <ellipse cx={W * 0.22} cy={H * 0.3} rx={W * 0.34} ry={H * 0.4} fill="#0b6bcb" opacity=".10" />
                <ellipse cx={W * 0.82} cy={H * 0.78} rx={W * 0.3} ry={H * 0.36} fill="#2e86ff" opacity=".08" />
                {centre && geofenceKm ? (
                    <g>
                        <circle cx={proj.x(centre.lng)} cy={proj.y(centre.lat)} r={proj.kmToPx(geofenceKm)}
                            fill="#2e86ff" fillOpacity=".06" stroke="#7fb0e6" strokeOpacity=".55" strokeDasharray="7 6" strokeWidth="1.6" />
                        <circle cx={proj.x(centre.lng)} cy={proj.y(centre.lat)} r="5" fill="#fff" stroke="#0047ab" strokeWidth="2.5" />
                        <text x={proj.x(centre.lng) + 11} y={proj.y(centre.lat) + 4} fill="#d9e8f8" fontSize="14" fontWeight="700">{centre.label}</text>
                        <text x={proj.x(centre.lng) + 11} y={proj.y(centre.lat) + 22} fill="#7fb0e6" fontSize="11.5" fontWeight="600">{geofenceKm} km geofence</text>
                    </g>
                ) : centre ? (
                    <g>
                        <circle cx={proj.x(centre.lng)} cy={proj.y(centre.lat)} r="5" fill="#fff" stroke="#0047ab" strokeWidth="2.5" />
                        <text x={proj.x(centre.lng) + 11} y={proj.y(centre.lat) + 4} fill="#d9e8f8" fontSize="14" fontWeight="700">{centre.label}</text>
                    </g>
                ) : null}
                {trail.length > 1 && (
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <path d={trailPath} stroke="#2e86ff" strokeOpacity=".25" strokeWidth="9" />
                        <path d={trailPath} stroke="url(#rf-trail)" strokeWidth="3.2" />
                        <circle cx={proj.x(trail[0].longitude)} cy={proj.y(trail[0].latitude)} r="6" fill="#fff" stroke="#0047ab" strokeWidth="3" />
                    </g>
                )}
                {markers.map((m) => {
                    const cx = proj.x(m.lng), cy = proj.y(m.lat);
                    const color = stateColor[m.state] ?? '#2e86ff';
                    const selected = selectedId === m.id;
                    return (
                        <g key={m.id} onClick={() => onSelect?.(m.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
                            <circle cx={cx} cy={cy} r={selected ? 34 : 24} fill="url(#rf-glow)" />
                            {m.immobilised && <circle cx={cx} cy={cy} r="17" fill="none" stroke="#a78bfa" strokeWidth="2.4" strokeDasharray="4 3" />}
                            <circle cx={cx} cy={cy} r={selected ? 13 : 10.5} fill={color} stroke="#fff" strokeWidth="2.6" />
                            <circle cx={cx} cy={cy} r="3.6" fill="#fff" />
                            {(selected || m.state === 'on_trip' || m.state === 'overdue' || markers.length === 1) && (() => {
                                const labelW = Math.max(96, m.label.length * 7.4 + 20, (m.sub?.length ?? 0) * 6 + 20);
                                const flip = cx + 15 + labelW > W - 8;
                                const lx = flip ? cx - 15 - labelW : cx + 15;
                                return (
                                    <g>
                                        <rect x={lx} y={cy - 24} rx="8" width={labelW} height={m.sub ? 40 : 26}
                                            fill="#ffffff" fillOpacity=".96" />
                                        <text x={lx + 9} y={cy - 7} fill="#001233" fontSize="12.5" fontWeight="800">{m.label}</text>
                                        {m.sub && <text x={lx + 9} y={cy + 9} fill="#4d6482" fontSize="10.5" fontWeight="600">{m.sub}</text>}
                                    </g>
                                );
                            })()}
                        </g>
                    );
                })}
                {/* scale bar + coordinates */}
                <g>
                    <rect x="18" y={H - 34} width="120" height="5" rx="2.5" fill="#ffffff" fillOpacity=".75" />
                    <text x="18" y={H - 42} fill="#b3d1f1" fontSize="11.5" fontWeight="700">{scaleLabel}</text>
                    <text x={W - 18} y={H - 18} textAnchor="end" fill="#7fb0e6" fontSize="11" fontWeight="600">
                        {proj.minLat.toFixed(3)}°–{proj.maxLat.toFixed(3)}° N · {proj.minLng.toFixed(3)}°–{proj.maxLng.toFixed(3)}° E
                    </text>
                </g>
            </svg>
        </div>
    );
}

export function MapLegend({ states }: { states: string[] }) {
    return (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {states.map((s) => (
                <span key={s} className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: stateColor[s] ?? '#2e86ff' }} />
                    {stateLabel[s] ?? s}
                </span>
            ))}
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <span className="h-3 w-3 rounded-full border-2 border-dashed border-violet-400" /> Immobilised
            </span>
        </div>
    );
}
