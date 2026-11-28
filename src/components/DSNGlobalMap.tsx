import React, { useMemo, useState } from 'react';
import { Radio, ArrowUpRight, ArrowDownLeft, Globe, Satellite, Navigation } from 'lucide-react';
import { DSNFeedData, DSNStation, formatCraftName, formatDataRate, craftToSkyId } from '../utils/dsnTelemetry';
import { haptics } from '../utils/haptics';

interface StationGeoSpec {
  code: string;
  shortName: string;
  city: string;
  lat: number;
  lon: number;
  dishPrimary: string;
  earthUrl: string;
}

const DSN_COMPLEXES: StationGeoSpec[] = [
  {
    code: 'gdscc',
    shortName: 'Goldstone',
    city: 'California, USA',
    lat: 35.4267,
    lon: -116.89,
    dishPrimary: 'DSS-14 (70m)',
    earthUrl: 'https://earth.google.com/web/@35.4267,-116.8900,1000a,35d,0y,0h,0t,0r',
  },
  {
    code: 'mdscc',
    shortName: 'Madrid',
    city: 'Spain',
    lat: 40.4272,
    lon: -4.2497,
    dishPrimary: 'DSS-63 (70m)',
    earthUrl: 'https://earth.google.com/web/@40.4272,-4.2497,1000a,35d,0y,0h,0t,0r',
  },
  {
    code: 'cdscc',
    shortName: 'Canberra',
    city: 'Australia',
    lat: -35.4014,
    lon: 148.9817,
    dishPrimary: 'DSS-43 (70m)',
    earthUrl: 'https://earth.google.com/web/@-35.4014,148.9817,1000a,35d,0y,0h,0t,0r',
  },
];

// Simplified equirectangular continent outlines (lon -180..180, lat 90..-90 mapped to 720x360)
const CONTINENT_PATHS: string[] = [
  // North America
  'M 55 58 L 95 44 L 156 42 L 210 56 L 236 86 L 204 114 L 178 134 L 160 154 L 146 164 L 128 148 L 114 126 L 86 106 L 62 84 Z',
  // Greenland
  'M 222 28 L 274 20 L 292 44 L 266 64 L 234 54 Z',
  // South America
  'M 192 172 L 228 178 L 258 206 L 248 242 L 222 288 L 206 314 L 194 282 L 182 222 Z',
  // Europe
  'M 328 58 L 368 44 L 414 48 L 424 72 L 398 92 L 366 96 L 342 92 L 326 78 Z',
  // Africa
  'M 332 106 L 378 104 L 418 122 L 434 156 L 416 206 L 392 252 L 372 254 L 354 204 L 330 162 L 322 132 Z',
  // Asia
  'M 414 48 L 498 34 L 588 40 L 654 60 L 644 88 L 604 116 L 568 146 L 534 148 L 496 156 L 464 134 L 430 118 L 412 86 Z',
  // SE Asia / Maritime
  'M 562 158 L 598 164 L 616 184 L 580 188 L 558 174 Z',
  // Australia
  'M 578 214 L 634 212 L 656 244 L 636 274 L 588 268 L 570 242 Z',
  // Aotearoa New Zealand (Mahia LC-1 launch corridor)
  'M 684 252 L 696 244 L 692 268 L 676 286 L 672 272 Z',
];

function lonLatToSvg(lat: number, lon: number): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * 720,
    y: ((90 - lat) / 180) * 360,
  };
}

function getJwstLockMetrics(station: DSNStation | undefined, geo: StationGeoSpec, utcMs: number) {
  const jwstSignals: Array<{ dish: string; dir: 'up' | 'down'; band: string; rate: number }> = [];
  if (station) {
    for (const d of station.dishes) {
      for (const s of d.signals) {
        const code = s.craft.toUpperCase();
        if (code === 'JWST' || code === '-98') {
          jwstSignals.push({ dish: d.name, dir: s.dir, band: s.band, rate: s.rate });
        }
      }
    }
  }

  // Approximate JWST L2 anti-solar line-of-sight elevation from station longitude at current UTC
  const date = new Date(utcMs);
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const subSolarLon = ((12 - utcHours) * 15 + 540) % 360 - 180;
  const l2Lon = ((subSolarLon + 180 + 540) % 360) - 180; // Sun-Earth L2 is anti-solar
  const hourAngleRad = ((geo.lon - l2Lon) * Math.PI) / 180;
  const latRad = (geo.lat * Math.PI) / 180;
  // Rough seasonal solar declination
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (utcMs - startOfYear) / 86400000;
  const sunDecRad = (-23.44 * Math.PI) / 180 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const l2DecRad = -sunDecRad;
  const sinEl = Math.sin(latRad) * Math.sin(l2DecRad) + Math.cos(latRad) * Math.cos(l2DecRad) * Math.cos(hourAngleRad);
  const approxElevationDeg = Math.asin(Math.max(-1, Math.min(1, sinEl))) * (180 / Math.PI);

  const hasLiveCarrier = jwstSignals.length > 0;
  const totalRateBps = jwstSignals.reduce((acc, s) => acc + (s.rate || 0), 0);

  return {
    hasLiveCarrier,
    inLineOfSight: approxElevationDeg > 5,
    approxElevationDeg,
    jwstSignals,
    totalRateBps,
    totalCraftCount: station
      ? station.dishes.reduce((acc, d) => acc + d.signals.length, 0)
      : 0,
  };
}

interface DSNGlobalMapProps {
  data: DSNFeedData | null;
  currentTimeMs?: number;
  onFly: (skyId: string) => void;
}

export const DSNGlobalMap: React.FC<DSNGlobalMapProps> = ({
  data,
  currentTimeMs,
  onFly,
}) => {
  const effectiveUtcMs = currentTimeMs ?? Date.now();
  const [selectedCode, setSelectedCode] = useState<string>('gdscc');

  const stationByCode = useMemo(() => {
    const map = new Map<string, DSNStation>();
    (data?.stations || []).forEach((s) => {
      map.set(s.code.toLowerCase(), s);
    });
    return map;
  }, [data]);

  const solarGeometry = useMemo(() => {
    const date = new Date(effectiveUtcMs);
    const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    const subSolarLon = ((12 - utcHours) * 15 + 540) % 360 - 180;
    const antiSolarLon = ((subSolarLon + 180 + 540) % 360) - 180;
    const subSolarSvg = lonLatToSvg(0, subSolarLon);
    const l2BoresightSvg = lonLatToSvg(0, antiSolarLon);

    // Night shadow polygon centered on anti-solar longitude (180 deg wide band)
    const nightLeftLon = antiSolarLon - 90;
    const nightWidthPx = 360; // 180 deg of 720px map
    const nightX = ((nightLeftLon + 180 + 360) % 360) * 2;

    return { subSolarSvg, l2BoresightSvg, nightX, nightWidthPx };
  }, [effectiveUtcMs]);

  const enrichedStations = useMemo(() => {
    return DSN_COMPLEXES.map((geo) => {
      // Match code robustly (NASA feed uses gdscc / mdscc / cdscc or goldstone / madrid / canberra)
      const station =
        stationByCode.get(geo.code) ||
        stationByCode.get(geo.shortName.toLowerCase());
      const svg = lonLatToSvg(geo.lat, geo.lon);
      const lock = getJwstLockMetrics(station, geo, effectiveUtcMs);
      return { geo, station, svg, lock };
    });
  }, [stationByCode, effectiveUtcMs]);

  const selectedStation =
    enrichedStations.find((s) => s.geo.code === selectedCode) || enrichedStations[0];

  const activeJwstCount = enrichedStations.filter((s) => s.lock.hasLiveCarrier).length;

  return (
    <div className="space-y-3 font-mono text-fg">
      {/* SUMMARY HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          Global 3-Complex Triangulation · {activeJwstCount > 0 ? `${activeJwstCount} complex locked to JWST` : 'Scanning Ka-band horizon'}
        </span>
        <span className="tabular-nums text-fg/80">
          L2 Anti-Solar Boresight Active
        </span>
      </div>

      {/* INTERACTIVE EQUIRECTANGULAR EARTH TELEMETRY MAP */}
      <div className="relative rounded-lg border border-line bg-[#060b14] overflow-hidden">
        <svg
          viewBox="0 0 720 360"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Global Deep Space Network Earth Map showing Goldstone, Madrid, and Canberra antenna lock status with JWST"
        >
          <defs>
            <pattern id="dsnGrid" width="60" height="45" patternUnits="userSpaceOnUse">
              <path d="M 60 0 L 0 0 0 45" fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="0.7" />
            </pattern>
            <linearGradient id="nightTint" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(2, 6, 18, 0.0)" />
              <stop offset="15%" stopColor="rgba(2, 6, 18, 0.56)" />
              <stop offset="85%" stopColor="rgba(2, 6, 18, 0.56)" />
              <stop offset="100%" stopColor="rgba(2, 6, 18, 0.0)" />
            </linearGradient>
          </defs>

          {/* Ocean Base & Latitude/Longitude Graticule */}
          <rect width="720" height="360" fill="#071120" />
          <rect width="720" height="360" fill="url(#dsnGrid)" />
          <line x1="0" y1="180" x2="720" y2="180" stroke="rgba(56, 189, 248, 0.18)" strokeDasharray="4 4" strokeWidth="0.8" />

          {/* Continents */}
          <g fill="#15253d" stroke="#2b456b" strokeWidth="1.1">
            {CONTINENT_PATHS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>

          {/* Real-Time Night Hemisphere (L2 Anti-Solar Viewing Side) */}
          <rect
            x={solarGeometry.nightX}
            y={0}
            width={solarGeometry.nightWidthPx}
            height={360}
            fill="url(#nightTint)"
          />
          {solarGeometry.nightX + solarGeometry.nightWidthPx > 720 && (
            <rect
              x={solarGeometry.nightX - 720}
              y={0}
              width={solarGeometry.nightWidthPx}
              height={360}
              fill="url(#nightTint)"
            />
          )}

          {/* Anti-Solar JWST L2 Sub-Point Marker */}
          <g transform={`translate(${solarGeometry.l2BoresightSvg.x}, ${solarGeometry.l2BoresightSvg.y})`}>
            <circle r="7" fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
            <circle r="2.5" fill="#f59e0b" />
            <text
              y="-11"
              textAnchor="middle"
              fill="#fbbf24"
              fontSize="9"
              fontWeight="bold"
              fontFamily="monospace"
            >
              JWST L2 ZENITH
            </text>
          </g>

          {/* Station RF Beam Arcs & Pulsing Signal Lock Nodes */}
          {enrichedStations.map(({ geo, svg, lock }) => {
            const isSelected = geo.code === selectedStation.geo.code;
            const locked = lock.hasLiveCarrier;
            const los = lock.inLineOfSight;
            const nodeColor = locked ? '#2fdbc4' : los ? '#f59e0b' : '#64748b';

            return (
              <g key={geo.code} className="cursor-pointer" onClick={() => {
                haptics.tap();
                setSelectedCode(geo.code);
              }}>
                {/* Telemetry link arc toward L2 zenith if locked */}
                {locked && (
                  <line
                    x1={svg.x}
                    y1={svg.y}
                    x2={solarGeometry.l2BoresightSvg.x}
                    y2={solarGeometry.l2BoresightSvg.y}
                    stroke="#2fdbc4"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                    opacity="0.65"
                  />
                )}

                {/* Pulsing wavefront rings when carrier is locked with JWST */}
                {locked && (
                  <>
                    <circle cx={svg.x} cy={svg.y} r="10" fill="none" stroke="#2fdbc4" strokeWidth="1.5" opacity="0.8">
                      <animate attributeName="r" from="6" to="28" dur="2.1s" repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.85" to="0" dur="2.1s" repeatCount="indefinite" />
                    </circle>
                    <circle cx={svg.x} cy={svg.y} r="10" fill="none" stroke="#2fdbc4" strokeWidth="1.1" opacity="0.6">
                      <animate attributeName="r" from="6" to="28" dur="2.1s" begin="1.05s" repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.75" to="0" dur="2.1s" begin="1.05s" repeatCount="indefinite" />
                    </circle>
                  </>
                )}

                {/* Selection ring */}
                {isSelected && (
                  <circle
                    cx={svg.x}
                    cy={svg.y}
                    r="12"
                    fill="none"
                    stroke="#f8fafc"
                    strokeWidth="1.5"
                    opacity="0.9"
                  />
                )}

                {/* Ground station marker */}
                <circle cx={svg.x} cy={svg.y} r="5.5" fill={nodeColor} stroke="#060b14" strokeWidth="1.5" />

                {/* Station Label */}
                <text
                  x={svg.x}
                  y={geo.lat < 0 ? svg.y + 17 : svg.y - 12}
                  textAnchor="middle"
                  fill={isSelected ? '#ffffff' : nodeColor}
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {geo.shortName.toUpperCase()} {locked ? '· LOCK' : los ? '· LOS' : ''}
                </text>
              </g>
            );
          })}
        </svg>

        {/* MAP LEGEND STRIP */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-line bg-bg/90 text-[10px] text-muted">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-signal font-semibold">
              <Radio className="w-3 h-3" />
              JWST Signal Lock (Pulsing)
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span>◆</span>
              L2 Line-of-Sight Standby
            </span>
          </div>
          <span className="tabular-nums">Click complex to inspect dishes</span>
        </div>
      </div>

      {/* STATION SELECTOR BUTTONS (MOBILE-FRIENDLY >=44PX) */}
      <div className="grid grid-cols-3 gap-1.5">
        {enrichedStations.map(({ geo, lock }) => {
          const isSelected = geo.code === selectedStation.geo.code;
          return (
            <button
              key={geo.code}
              type="button"
              onClick={() => {
                haptics.tap();
                setSelectedCode(geo.code);
              }}
              className={`min-h-11 px-2 py-1.5 rounded-lg border text-left transition-colors ${
                isSelected
                  ? 'border-signal bg-signal/15 text-fg'
                  : 'border-line bg-bg/60 text-muted hover:text-fg hover:bg-raised'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold truncate">{geo.shortName}</span>
                <span
                  className={`text-[9px] font-bold uppercase ${
                    lock.hasLiveCarrier
                      ? 'text-signal'
                      : lock.inLineOfSight
                      ? 'text-amber-300'
                      : 'text-muted'
                  }`}
                >
                  {lock.hasLiveCarrier ? 'LOCK' : lock.inLineOfSight ? 'LOS' : 'HORIZ'}
                </span>
              </div>
              <span className="text-[10px] text-muted block truncate tabular-nums">
                {lock.hasLiveCarrier
                  ? formatDataRate(lock.totalRateBps)
                  : `El ${Math.round(lock.approxElevationDeg)}°`}
              </span>
            </button>
          );
        })}
      </div>

      {/* SELECTED COMPLEX LIVE TELEMETRY INSPECTOR */}
      <div className="rounded-lg border border-line bg-bg/70 p-3 space-y-2.5 text-xs">
        <div className="flex items-start justify-between gap-2 border-b border-line/60 pb-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-fg">
                {selectedStation.geo.shortName} Deep Space Complex
              </span>
              <span
                className={`text-[10px] font-bold uppercase ${
                  selectedStation.lock.hasLiveCarrier
                    ? 'text-signal'
                    : selectedStation.lock.inLineOfSight
                    ? 'text-amber-300'
                    : 'text-muted'
                }`}
              >
                {selectedStation.lock.hasLiveCarrier
                  ? '● JWST Carrier Locked'
                  : selectedStation.lock.inLineOfSight
                  ? '▲ L2 In View (Standby)'
                  : '○ Below Horizon'}
              </span>
            </div>
            <p className="text-[11px] text-muted tabular-nums">
              {selectedStation.geo.city} · {selectedStation.geo.lat.toFixed(2)}°, {selectedStation.geo.lon.toFixed(2)}° · Primary {selectedStation.geo.dishPrimary}
            </p>
          </div>

          <a
            href={selectedStation.geo.earthUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-signal hover:underline flex items-center gap-1 shrink-0"
          >
            <Globe className="w-3 h-3" />
            Earth 3D
          </a>
        </div>

        {/* JWST Lock Details */}
        {selectedStation.lock.hasLiveCarrier ? (
          <div className="space-y-1.5">
            {selectedStation.lock.jwstSignals.map((sig, idx) => (
              <div
                key={`${sig.dish}-${idx}`}
                className="flex items-center justify-between gap-2 rounded bg-surface/90 border border-signal/35 px-2.5 py-1.5 text-[11px] tabular-nums"
              >
                <span className="flex items-center gap-1.5">
                  {sig.dir === 'up' ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-signal" />
                  ) : (
                    <ArrowDownLeft className="w-3.5 h-3.5 text-flare" />
                  )}
                  <span className="font-bold text-fg">{sig.dish}</span>
                  <span className="text-muted">JWST {sig.dir === 'up' ? 'Uplink' : 'Downlink'} ({sig.band}-band)</span>
                </span>
                <span className="font-bold text-signal">{formatDataRate(sig.rate)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-muted bg-surface/60 border border-line/50 rounded px-2.5 py-2">
            JWST boresight currently handed off to active night-hemisphere DSN complex (approx. elevation {selectedStation.lock.approxElevationDeg.toFixed(1)}°).
          </div>
        )}

        {/* Other Active Spacecraft on this Complex */}
        {selectedStation.station && selectedStation.station.dishes.some((d) => d.signals.length > 0) && (
          <div className="space-y-1 pt-1">
            <div className="text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Satellite className="w-3 h-3 text-flare" />
              Active Dish Carriers ({selectedStation.lock.totalCraftCount})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {selectedStation.station.dishes.flatMap((d) =>
                d.signals.map((sig, idx) => {
                  const skyId = craftToSkyId(sig.craft);
                  const label = formatCraftName(sig.craft);
                  const rate = formatDataRate(sig.rate);
                  return skyId ? (
                    <button
                      key={`${d.name}-${idx}`}
                      type="button"
                      onClick={() => {
                        haptics.selectTarget();
                        onFly(skyId);
                      }}
                      className="min-h-10 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-raised/70 hover:bg-raised border border-line/50 text-left text-[11px] transition-colors"
                    >
                      <span className="truncate font-semibold text-fg">
                        {d.name.split(' ')[0]} · {label}
                      </span>
                      <span className="text-signal flex items-center gap-1 shrink-0 tabular-nums">
                        {rate}
                        <Navigation className="w-3 h-3" />
                      </span>
                    </button>
                  ) : (
                    <div
                      key={`${d.name}-${idx}`}
                      className="min-h-10 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-surface/60 border border-line/40 text-[11px] text-muted"
                    >
                      <span className="truncate">
                        {d.name.split(' ')[0]} · {label}
                      </span>
                      <span className="shrink-0 tabular-nums">{rate}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
