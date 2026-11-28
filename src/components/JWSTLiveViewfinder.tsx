import React, { useState, useEffect } from 'react';
import {
  X,
  Compass,
  Target,
  Camera,
  Footprints,
  Car,
  Plane,
  Volume2,
  Ruler,
  Play,
  Pause,
  Sliders,
  Sparkles,
  Grid3X3,
} from 'lucide-react';
import { getFullTravelMetrics } from '../utils/distanceCalculator';
import { JWST4DViewport } from './JWST4DViewport';

export interface ScienceObservationTarget {
  id: string;
  name: string;
  catalogId?: string;
  type: string;
  instrument: 'NIRCam' | 'MIRI' | 'NIRSpec' | 'NIRISS';
  filters: string[];
  defaultWavelengthUm: number;
  ra: string;
  dec: string;
  distance: string;
  expTotalSec: number;
  expCurrentSec: number;
  description: string;
  visualTheme: 'nebula' | 'galaxy' | 'planet' | 'cluster' | 'jet';
}

export const OBSERVATION_SCHEDULE: ScienceObservationTarget[] = [
  {
    id: 'lhs475b_target',
    name: 'LHS 475 b (JWST Discovered Rocky World)',
    catalogId: 'lhs475b',
    type: 'Terrestrial Rocky Exoplanet (99% Earth Radius)',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'G395H / F290LP'],
    defaultWavelengthUm: 2.8,
    ra: '19h 20m 54.4s',
    dec: '-82° 33′ 16″',
    distance: '40.7 light years',
    expTotalSec: 2100,
    expCurrentSec: 1680,
    description:
      'NIRSpec prism transmission spectrum confirming a tidally locked rocky, Earth-sized world orbiting red dwarf LHS 475.',
    visualTheme: 'planet',
  },
  {
    id: 'k218b_target',
    name: 'K2-18 b (Hycean Ocean World CO₂ / CH₄)',
    catalogId: 'k218b',
    type: 'Hycean Sub-Neptune (8.63 M⊕ Ocean World)',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'G235H / F170LP'],
    defaultWavelengthUm: 3.3,
    ra: '11h 18m 23.8s',
    dec: '+07° 59′ 16″',
    distance: '124 light years',
    expTotalSec: 2700,
    expCurrentSec: 2150,
    description:
      'Detection of methane (CH₄) and carbon dioxide (CO₂) with absence of ammonia, indicating a global liquid ocean under a H₂ atmosphere.',
    visualTheme: 'planet',
  },
  {
    id: 'trappist1e_target',
    name: 'TRAPPIST-1 e Habitable Zone Search',
    catalogId: 'trappist1e',
    type: 'Habitable Zone Earth-Sized Planet',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'F290LP'],
    defaultWavelengthUm: 2.1,
    ra: '23h 06m 29.3s',
    dec: '-05° 02′ 29″',
    distance: '40 light years',
    expTotalSec: 3600,
    expCurrentSec: 2940,
    description:
      'Transmission spectroscopy probing for CO₂ / N₂ atmospheric biosignature gas absorbers in the habitable zone eyeball ocean belt.',
    visualTheme: 'planet',
  },
  {
    id: 'gliese12b_target',
    name: 'Gliese 12 b (2024 Temperate World Discovery)',
    catalogId: 'gliese12b',
    type: 'Temperate Earth-Sized World (~315 K)',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'F170LP'],
    defaultWavelengthUm: 1.9,
    ra: '00h 15m 49.2s',
    dec: '+13° 33′ 22″',
    distance: '39.7 light years',
    expTotalSec: 2400,
    expCurrentSec: 1820,
    description:
      'TESS/CHEOPS 2024 discovery follow-up measuring transmission spectra for a temperate secondary atmosphere.',
    visualTheme: 'planet',
  },
  {
    id: 'wasp39b_target',
    name: 'WASP-39 b (Photochemical SO₂ Atmosphere)',
    catalogId: 'wasp39b',
    type: 'Puffy Hot Saturn Exoplanet',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'NIRISS SOSS', 'MIRI LRS'],
    defaultWavelengthUm: 4.05,
    ra: '14h 29m 18.4s',
    dec: '-03° 26′ 40″',
    distance: '700 light years',
    expTotalSec: 1800,
    expCurrentSec: 1510,
    description:
      'First definitive photochemistry detection in an exoplanet atmosphere, showing SO₂ produced by stellar UV light.',
    visualTheme: 'planet',
  },
  {
    id: 'wasp96b',
    name: 'WASP-96b Atmospheric Transit',
    catalogId: 'wasp',
    type: 'Hot Saturn Exoplanet (H₂O Spectral Survey)',
    instrument: 'NIRSpec',
    filters: ['PRISM 0.6-5.3µm', 'F290LP', 'F170LP'],
    defaultWavelengthUm: 1.4,
    ra: '00h 02m 14.8s',
    dec: '-42° 18′ 22″',
    distance: '1,150 light years',
    expTotalSec: 1800,
    expCurrentSec: 1240,
    description:
      'Transmission spectroscopy measuring water vapor absorption dips during stellar occultation.',
    visualTheme: 'planet',
  },
  {
    id: 'carina',
    name: 'Carina Nebula (Cosmic Cliffs - NGC 3372)',
    catalogId: 'm42',
    type: 'Star-Forming Region / H II Region',
    instrument: 'NIRCam',
    filters: ['F090W (0.9µm)', 'F200W (2.0µm)', 'F444W (4.4µm)'],
    defaultWavelengthUm: 4.4,
    ra: '10h 45m 08.5s',
    dec: '-59° 52′ 04″',
    distance: '7,600 light years',
    expTotalSec: 3600,
    expCurrentSec: 2890,
    description:
      'Deep infrared imaging exposing UV-eroded mountain-like dust cliffs and protostellar bipolar jets.',
    visualTheme: 'nebula',
  },
  {
    id: 'smacs0723',
    name: 'SMACS 0723 Deep Field',
    catalogId: 'm87',
    type: 'Gravitational Lensing Galaxy Cluster',
    instrument: 'NIRCam',
    filters: ['F090W (0.9µm)', 'F200W (2.0µm)', 'F356W (3.6µm)', 'F444W (4.4µm)'],
    defaultWavelengthUm: 3.56,
    ra: '07h 23m 19.5s',
    dec: '-73° 27′ 15″',
    distance: '4.6 billion light years',
    expTotalSec: 7200,
    expCurrentSec: 5120,
    description:
      'Massive cluster warping spacetime to lens thousands of high-redshift z > 10 primitive early galaxies into Einstein arcs.',
    visualTheme: 'cluster',
  },
  {
    id: 'pillars',
    name: 'Pillars of Creation (Messier 16)',
    catalogId: 'm42',
    type: 'Interstellar Gas & Dust Columns',
    instrument: 'MIRI',
    filters: ['F770W (7.7µm)', 'F1130W (11.3µm)', 'F1500W (15µm)'],
    defaultWavelengthUm: 11.3,
    ra: '18h 18m 48.0s',
    dec: '-13° 49′ 00″',
    distance: '6,500 light years',
    expTotalSec: 2400,
    expCurrentSec: 1980,
    description:
      'Mid-infrared mapping piercing towering elephant-trunk PAH dust columns to expose newborn protostars.',
    visualTheme: 'nebula',
  },
  {
    id: 'm87jet',
    name: 'M87* Relativistic Jet Core',
    catalogId: 'm87',
    type: 'Active Galactic Nucleus / Supermassive BH',
    instrument: 'MIRI',
    filters: ['F560W (5.6µm)', 'F1000W (10.0µm)'],
    defaultWavelengthUm: 5.6,
    ra: '12h 30m 49.4s',
    dec: '+12° 23′ 28″',
    distance: '53.5 million light years',
    expTotalSec: 1200,
    expCurrentSec: 890,
    description:
      'Synchrotron radiation from 5,000-light-year helical plasma jet launched by a 6.5-billion-solar-mass black hole.',
    visualTheme: 'jet',
  },
  {
    id: 'jupiter_aurora',
    name: 'Jupiter Polar Auroras & Rings',
    catalogId: 'jupiter',
    type: 'Gas Giant Planetary System',
    instrument: 'NIRCam',
    filters: ['F212N (2.12µm H₂)', 'F323N (3.23µm CH₄)'],
    defaultWavelengthUm: 2.12,
    ra: '02h 14m 10.2s',
    dec: '+12° 04′ 18″',
    distance: '42 light minutes (4.2 AU)',
    expTotalSec: 900,
    expCurrentSec: 640,
    description:
      'Narrowband infrared imaging revealing glowing H₃⁺ polar auroral curtains, Great Red Spot storms, and tenuous rings.',
    visualTheme: 'planet',
  },
];

export function parseWavelengthFromFilter(filterLabel: string, fallbackUm: number): number {
  const match = filterLabel.match(/(\d+(?:\.\d+)?)\s*µm/i);
  if (match) {
    return parseFloat(match[1]);
  }
  if (/F090W/i.test(filterLabel)) return 0.9;
  if (/F150W/i.test(filterLabel)) return 1.5;
  if (/F170LP/i.test(filterLabel)) return 1.7;
  if (/F200W/i.test(filterLabel)) return 2.0;
  if (/F290LP/i.test(filterLabel)) return 2.9;
  if (/F356W/i.test(filterLabel)) return 3.56;
  if (/F444W/i.test(filterLabel)) return 4.44;
  if (/MIRI LRS/i.test(filterLabel)) return 7.5;
  if (/NIRISS SOSS/i.test(filterLabel)) return 1.8;
  return fallbackUm;
}

export function resolveObservationTarget(idOrCatalogId: string): ScienceObservationTarget {
  return (
    OBSERVATION_SCHEDULE.find((t) => t.id === idOrCatalogId) ||
    OBSERVATION_SCHEDULE.find((t) => t.catalogId === idOrCatalogId) ||
    OBSERVATION_SCHEDULE[0]
  );
}

interface JWSTLiveViewfinderProps {
  initialTargetId?: string;
  onClose: () => void;
  onLaunch4DFeed?: (target: ScienceObservationTarget, wavelengthUm: number) => void;
}

export const JWSTLiveViewfinder: React.FC<JWSTLiveViewfinderProps> = ({
  initialTargetId,
  onClose,
  onLaunch4DFeed,
}) => {
  const [activeTarget, setActiveTarget] = useState<ScienceObservationTarget>(() =>
    initialTargetId ? resolveObservationTarget(initialTargetId) : OBSERVATION_SCHEDULE[0]
  );
  const [activeFilter, setActiveFilter] = useState<string>(activeTarget.filters[0]);
  const [wavelengthUm, setWavelengthUm] = useState<number>(activeTarget.defaultWavelengthUm);
  const [isPlaying4D, setIsPlaying4D] = useState<boolean>(true);
  const [timePhase, setTimePhase] = useState<number>(0);
  const [timeRate4D, setTimeRate4D] = useState<number>(1.0);
  const [showSpacetimeGrid, setShowSpacetimeGrid] = useState<boolean>(true);
  const [showMicroshutters, setShowMicroshutters] = useState<boolean>(false);
  const [showGuider, setShowGuider] = useState<boolean>(true);
  const [showSpikes, setShowSpikes] = useState<boolean>(true);
  const [expSec, setExpSec] = useState<number>(activeTarget.expCurrentSec);

  // Sync active filter & default wavelength when target changes
  useEffect(() => {
    setActiveFilter(activeTarget.filters[0]);
    setWavelengthUm(activeTarget.defaultWavelengthUm);
    setExpSec(activeTarget.expCurrentSec);
  }, [activeTarget]);

  // Exposure timer loop
  useEffect(() => {
    const interval = setInterval(() => {
      setExpSec((prev) => (prev >= activeTarget.expTotalSec ? 0 : prev + 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTarget]);

  const expPct = Math.min(100, (expSec / activeTarget.expTotalSec) * 100);
  const spectralBandLabel =
    wavelengthUm < 1.5
      ? 'Visible-NIR Edge'
      : wavelengthUm < 5.0
      ? 'Near-Infrared (NIRCam / NIRSpec)'
      : 'Mid-Infrared Dust-Penetrating (MIRI)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85">
      <div className="relative flex flex-col w-full max-w-5xl max-h-[94vh] border border-line bg-surface rounded-lg shadow-2xl overflow-hidden font-mono">
        {/* 1. HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line bg-bg">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-signal" />
            <div>
              <h2 className="text-xs font-bold text-flare tracking-widest uppercase flex flex-wrap items-center gap-2">
                <span>JWST 4D OPTICAL VIEWFINDER</span>
                <span className="text-[10px] text-signal font-semibold bg-signal/15 border border-signal/30 px-2 py-0.5 rounded">
                  3D SPACE + Δt + λ({wavelengthUm.toFixed(2)}µm)
                </span>
              </h2>
              <p className="text-[10px] text-muted">
                Drag to orbit 3D · Scroll to zoom · Scrub 4D spacetime &amp; hyperspectral IR bands
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onLaunch4DFeed && (
              <button
                type="button"
                onClick={() => {
                  onLaunch4DFeed(activeTarget, wavelengthUm);
                  onClose();
                }}
                className="min-h-8 px-3 text-xs bg-signal text-signal-ink font-bold rounded hover:bg-signal/90 transition-colors flex items-center gap-1.5 shadow-lg"
                title="Slew 3D Universe Camera to Target & Stream Live 4D Imagery Feed"
              >
                <Compass className="w-3.5 h-3.5" />
                Live 4D Target Feed
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-8 px-2 text-muted hover:text-fg hover:bg-raised transition-colors rounded"
              aria-label="Close viewfinder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. TARGET & INSTRUMENT FILTER BAR */}
        <div className="px-4 py-2 bg-bg/80 border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <Target className="w-4 h-4 text-flare shrink-0" />
            <span className="text-muted text-[11px] shrink-0">TARGET:</span>
            <select
              value={activeTarget.id}
              onChange={(e) => {
                const found = OBSERVATION_SCHEDULE.find((t) => t.id === e.target.value);
                if (found) setActiveTarget(found);
              }}
              className="bg-raised border border-line text-fg px-2.5 py-1 text-xs rounded focus:outline-none focus:border-flare font-bold flex-1"
            >
              {OBSERVATION_SCHEDULE.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.instrument})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            <span className="text-muted mr-1">FILTER:</span>
            {activeTarget.filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setActiveFilter(f);
                  setWavelengthUm(parseWavelengthFromFilter(f, activeTarget.defaultWavelengthUm));
                }}
                className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                  activeFilter === f
                    ? 'bg-flare text-flare-ink font-bold'
                    : 'bg-surface hover:bg-raised text-muted'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* 3. MAIN 4D WEBGL DETECTOR VIEWPORT */}
        <div className="relative h-[44vh] min-h-[290px] max-h-[52vh] bg-[#020409] overflow-hidden">
          <JWST4DViewport
            targetId={activeTarget.id}
            wavelengthUm={wavelengthUm}
            timePhase={timePhase}
            isPlaying4D={isPlaying4D}
            timeRate4D={timeRate4D}
            showSpacetimeGrid={showSpacetimeGrid}
            showSpikes={showSpikes}
            showMicroshutters={showMicroshutters}
            showGuider={showGuider}
          />

          {/* HUD TOP-LEFT (Solid/High-Contrast — NO backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 bg-bg/92 border border-line p-2 rounded text-[11px] space-y-0.5 shadow-lg">
            <div className="text-flare font-bold flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" />
              <span>{activeTarget.instrument.toUpperCase()} 4D BORESIGHT</span>
            </div>
            <div className="text-muted text-[10px]">
              RA: {activeTarget.ra} · DEC: {activeTarget.dec}
            </div>
            <div className="text-fg text-[10px]">DIST: {activeTarget.distance}</div>
          </div>

          {/* HUD TOP-RIGHT */}
          <div className="pointer-events-none absolute top-3 right-3 bg-bg/92 border border-line p-2 rounded text-[11px] text-right space-y-1 shadow-lg">
            <div className="text-signal font-bold">FILTER: {activeFilter}</div>
            <div className="text-muted text-[10px]">
              EXP: {expSec}s / {activeTarget.expTotalSec}s
            </div>
            <div className="w-32 bg-line h-1.5 rounded-full overflow-hidden ml-auto">
              <div className="bg-signal h-full transition-all duration-300" style={{ width: `${expPct}%` }} />
            </div>
          </div>

          {/* HUD BOTTOM-LEFT OVERLAY TOGGLES */}
          <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5 text-[10px]">
            <button
              type="button"
              onClick={() => setShowSpacetimeGrid((p) => !p)}
              className={`px-2 py-1 rounded border transition-colors flex items-center gap-1 ${
                showSpacetimeGrid
                  ? 'border-signal bg-bg/95 text-signal font-bold'
                  : 'border-line bg-bg/90 text-muted'
              }`}
            >
              <Grid3X3 className="w-3 h-3" />
              4D Spacetime Grid
            </button>
            <button
              type="button"
              onClick={() => setShowSpikes((p) => !p)}
              className={`px-2 py-1 rounded border transition-colors flex items-center gap-1 ${
                showSpikes
                  ? 'border-flare bg-bg/95 text-flare font-bold'
                  : 'border-line bg-bg/90 text-muted'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              6-Spike Optics
            </button>
            <button
              type="button"
              onClick={() => setShowGuider((p) => !p)}
              className={`px-2 py-1 rounded border transition-colors ${
                showGuider
                  ? 'border-signal bg-bg/95 text-signal font-bold'
                  : 'border-line bg-bg/90 text-muted'
              }`}
            >
              FGS Guider
            </button>
            <button
              type="button"
              onClick={() => setShowMicroshutters((p) => !p)}
              className={`px-2 py-1 rounded border transition-colors ${
                showMicroshutters
                  ? 'border-signal bg-bg/95 text-signal font-bold'
                  : 'border-line bg-bg/90 text-muted'
              }`}
            >
              Microshutters
            </button>
          </div>
        </div>

        {/* 4. 4D SPACETIME & HYPERSPECTRAL DIMENSION CONTROLS */}
        <div className="px-4 py-2.5 bg-raised border-t border-line grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* 4th Dimension: Temporal Evolution */}
          <div className="flex items-center gap-2.5 bg-bg/70 px-3 py-1.5 rounded border border-line/70">
            <button
              type="button"
              onClick={() => setIsPlaying4D((p) => !p)}
              className="px-2.5 py-1 rounded bg-signal/20 hover:bg-signal/30 border border-signal/40 text-signal font-bold flex items-center gap-1 shrink-0"
            >
              {isPlaying4D ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying4D ? '4D Live' : '4D Paused'}
            </button>

            <div className="flex-1">
              <div className="flex justify-between text-[10px] text-muted mb-0.5">
                <span>4D TEMPORAL PHASE (Δt)</span>
                <span className="text-fg font-bold">
                  {isPlaying4D ? `${timeRate4D.toFixed(1)}× Realtime` : `t = ${timePhase.toFixed(2)} rad`}
                </span>
              </div>
              {isPlaying4D ? (
                <input
                  type="range"
                  min={0.2}
                  max={4.0}
                  step={0.2}
                  value={timeRate4D}
                  onChange={(e) => setTimeRate4D(parseFloat(e.target.value))}
                  className="w-full accent-signal cursor-pointer"
                />
              ) : (
                <input
                  type="range"
                  min={0}
                  max={12.56}
                  step={0.05}
                  value={timePhase}
                  onChange={(e) => setTimePhase(parseFloat(e.target.value))}
                  className="w-full accent-signal cursor-pointer"
                />
              )}
            </div>
          </div>

          {/* Hyperspectral Infrared Dimension λ */}
          <div className="flex items-center gap-2.5 bg-bg/70 px-3 py-1.5 rounded border border-line/70">
            <Sliders className="w-4 h-4 text-flare shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-[10px] text-muted mb-0.5">
                <span>SPECTRAL AXIS λ: {spectralBandLabel}</span>
                <span className="text-flare font-bold">{wavelengthUm.toFixed(2)} µm</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={28.0}
                step={0.1}
                value={wavelengthUm}
                onChange={(e) => setWavelengthUm(parseFloat(e.target.value))}
                className="w-full accent-flare cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* 5. FOOTER SCIENCE METRICS & TRAVEL CALCULATIONS */}
        <div className="px-4 py-3 bg-bg border-t border-line text-xs space-y-2.5 overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="font-bold text-fg text-xs flex flex-wrap items-center gap-1.5">
                <span>{activeTarget.name}</span>
                <span className="text-[10px] text-muted font-normal">({activeTarget.type})</span>
              </h4>
              <p className="text-[11px] text-muted mt-0.5 max-w-2xl leading-relaxed">
                {activeTarget.description}
              </p>
            </div>

            <div className="text-right shrink-0 font-mono text-[11px]">
              <div className="text-emerald-400 font-bold">WAVEFRONT: 18.2 nm RMS</div>
              <div className="text-muted text-[10px]">MIRROR SEGMENTS: 18/18 PHASED</div>
            </div>
          </div>

          {activeTarget.catalogId && (() => {
            const m = getFullTravelMetrics(activeTarget.catalogId, Date.now());
            return (
              <div className="pt-2 border-t border-line/60 font-mono text-[11px]">
                <div className="text-[10px] text-flare uppercase font-bold tracking-wider mb-1 flex items-center gap-1">
                  <Ruler className="w-3 h-3" />
                  Distance &amp; Travel Time Calculations:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-fg bg-surface/80 border border-line p-2 rounded">
                  <div>
                    <span className="text-muted text-[9px] block">DISTANCES</span>
                    <span className="font-bold text-flare block text-xs">{m.kmFormatted}</span>
                    <span className="text-[9px] text-muted">{m.milesFormatted}</span>
                  </div>
                  <div>
                    <span className="text-muted text-[9px] block">WALKING (5 km/h)</span>
                    <span className="font-bold text-amber-300 text-xs flex items-center gap-1">
                      <Footprints className="w-3 h-3 text-amber-400" />
                      {m.walkingFormatted}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted text-[9px] block">DRIVING / FLYING</span>
                    <span className="font-bold text-blue-300 text-xs flex items-center gap-1">
                      <Car className="w-3 h-3 text-blue-400" />
                      Drive: {m.drivingFormatted}
                    </span>
                    <span className="text-[9px] text-emerald-300 flex items-center gap-1 mt-0.5">
                      <Plane className="w-2.5 h-2.5 text-emerald-400" />
                      Fly: {m.flyingFormatted}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted text-[9px] block">SOUND TRAVEL (343 m/s)</span>
                    <span className="font-bold text-purple-300 text-xs flex items-center gap-1">
                      <Volume2 className="w-3 h-3 text-purple-400" />
                      {m.soundFormatted}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
