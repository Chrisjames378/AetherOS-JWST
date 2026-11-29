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
  Activity,
  ZoomIn,
  ZoomOut,
  Gauge,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Crosshair,
  Minimize2,
  Maximize2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { getFullTravelMetrics } from '../utils/distanceCalculator';
import { useLiveImagery, IngestedSpaceImage } from '../utils/liveImagery';
import {
  CameraPositionReadout,
  CameraVantage,
  JWST4DViewport,
  LODLevel,
  ViewportPerfStats,
} from './JWST4DViewport';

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
  {
    id: 'halley_target',
    name: '1P/Halley (Nucleus & Twin Ion/Dust Tails)',
    catalogId: 'halley',
    type: 'Short-Period Retrograde Comet (e = 0.967)',
    instrument: 'NIRSpec',
    filters: ['F200W (2.0µm Coma)', 'F444W (4.4µm CO/CO₂)'],
    defaultWavelengthUm: 2.7,
    ra: '06h 42m 11.0s',
    dec: '+14° 22′ 08″',
    distance: '35.1 AU (inbound aphelion arc)',
    expTotalSec: 1500,
    expCurrentSec: 1120,
    description:
      'Spectral coma diagnostics tracking water vapor (H₂O), CO₂, and CO outgassing vents alongside the anti-solar blue ion plasma and golden dust tails.',
    visualTheme: 'jet',
  },
  {
    id: 'voyager1_target',
    name: 'Voyager 1 & Interstellar Heliopause',
    catalogId: 'voyager1',
    type: 'Interstellar Probe (>166 AU · Golden Record)',
    instrument: 'MIRI',
    filters: ['F770W (7.7µm Dust)', 'F1500W (15µm LISM)'],
    defaultWavelengthUm: 7.7,
    ra: '17h 12m 36.0s',
    dec: '+12° 10′ 48″',
    distance: '166.4 AU (22.9 light-hours)',
    expTotalSec: 1800,
    expCurrentSec: 1350,
    description:
      'High-magnification 4D boresight on Voyager 1 crossing the interstellar plasma wave bow beyond the Heliopause with 3.7 m dish, RTG boom, and 24k Golden Record.',
    visualTheme: 'cluster',
  },
  {
    id: 'saturn_target',
    name: 'Saturn (Cassini Rings & Titan)',
    catalogId: 'saturn',
    type: 'Ringed Gas Giant System',
    instrument: 'NIRCam',
    filters: ['F212N (2.12µm Ring Ice)', 'F323N (3.23µm Haze)'],
    defaultWavelengthUm: 2.12,
    ra: '23h 48m 19.2s',
    dec: '-03° 14′ 52″',
    distance: '9.58 AU (80 light-minutes)',
    expTotalSec: 1200,
    expCurrentSec: 940,
    description:
      'Crystalline water-ice ring bands separated by the Cassini Division alongside upper-atmosphere hydrocarbon haze and satellite Titan.',
    visualTheme: 'planet',
  },
  {
    id: 'orion_m42_target',
    name: 'Great Orion Nebula (M42 Trapezium Bar)',
    catalogId: 'm42',
    type: 'Diffuse Starburst Nursery & PDR',
    instrument: 'NIRCam',
    filters: ['F187N (1.87µm Pa-α)', 'F335M (3.35µm PAH)', 'F470N (4.7µm H₂)'],
    defaultWavelengthUm: 3.35,
    ra: '05h 35m 17.3s',
    dec: '-05° 23′ 28″',
    distance: '1,344 light years',
    expTotalSec: 3200,
    expCurrentSec: 2480,
    description:
      'Photodissociation region sculpted by massive OB Trapezium stars, revealing ionized PAH filaments and protoplanetary proplyd disks.',
    visualTheme: 'nebula',
  },
  {
    id: 'milkyway_core_target',
    name: 'Milky Way Barred Spiral & Sgr A*',
    catalogId: 'milkyway',
    type: 'SBbc Barred Spiral Galaxy Core',
    instrument: 'MIRI',
    filters: ['F200W (2.0µm Starlight)', 'F770W (7.7µm Dust)'],
    defaultWavelengthUm: 4.44,
    ra: '17h 45m 40.0s',
    dec: '-29° 00′ 28″',
    distance: '26,670 light years',
    expTotalSec: 4200,
    expCurrentSec: 3100,
    description:
      'Infrared view through galactic plane dust lanes revealing the 27° triaxial stellar bar, four spiral arms, and Sagittarius A* accretion flare.',
    visualTheme: 'galaxy',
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
  const direct =
    OBSERVATION_SCHEDULE.find((t) => t.id === idOrCatalogId) ||
    OBSERVATION_SCHEDULE.find((t) => t.catalogId === idOrCatalogId);
  if (direct) return direct;
  if (idOrCatalogId === 'voyager2' || idOrCatalogId === 'pioneer10' || idOrCatalogId === 'newhorizons') {
    return OBSERVATION_SCHEDULE.find((t) => t.id === 'voyager1_target') || OBSERVATION_SCHEDULE[0];
  }
  if (idOrCatalogId === 'neowise' || idOrCatalogId === 'halebopp' || idOrCatalogId === 'comet67p') {
    return OBSERVATION_SCHEDULE.find((t) => t.id === 'halley_target') || OBSERVATION_SCHEDULE[0];
  }
  if (idOrCatalogId === 'sgr' || idOrCatalogId === 'andromeda') {
    return OBSERVATION_SCHEDULE.find((t) => t.id === 'milkyway_core_target') || OBSERVATION_SCHEDULE[0];
  }
  return OBSERVATION_SCHEDULE[0];
}

interface SpectralFeatureBand {
  lambdaUm: number;
  label: string;
  depth: number; // positive = absorption dip, negative = emission peak
  color: string;
}

interface TargetSpectralProfile {
  unit: string;
  modeLabel: string;
  baseline: number;
  features: SpectralFeatureBand[];
}

const TARGET_SPECTRAL_PROFILES: Record<string, TargetSpectralProfile> = {
  lhs475b_target: {
    unit: 'ppm',
    modeLabel: 'Transmission Spectrum (Flat Silicate)',
    baseline: 485,
    features: [
      { lambdaUm: 2.8, label: 'Rock Thermal', depth: -18, color: '#fb923c' },
      { lambdaUm: 4.3, label: 'CO₂ Test', depth: 24, color: '#f59e0b' },
      { lambdaUm: 15.0, label: '15µm IR Flux', depth: -42, color: '#f97316' },
    ],
  },
  k218b_target: {
    unit: 'ppm',
    modeLabel: 'Hycean Biosignature Transmission',
    baseline: 2820,
    features: [
      { lambdaUm: 1.4, label: 'H₂O', depth: 65, color: '#38bdf8' },
      { lambdaUm: 3.3, label: 'CH₄', depth: 115, color: '#2fdbc4' },
      { lambdaUm: 4.3, label: 'CO₂', depth: 130, color: '#f59e0b' },
      { lambdaUm: 7.7, label: 'CH₄ Bend', depth: 75, color: '#34d399' },
    ],
  },
  trappist1e_target: {
    unit: 'ppm',
    modeLabel: 'Habitable Zone Secondary Atmosphere',
    baseline: 5140,
    features: [
      { lambdaUm: 1.4, label: 'H₂O', depth: 80, color: '#38bdf8' },
      { lambdaUm: 4.3, label: 'CO₂', depth: 120, color: '#f59e0b' },
      { lambdaUm: 9.6, label: 'O₃ Ozone', depth: 68, color: '#a78bfa' },
      { lambdaUm: 15.0, label: 'CO₂ Band', depth: 95, color: '#fbbf24' },
    ],
  },
  gliese12b_target: {
    unit: 'ppm',
    modeLabel: 'Temperate Exoplanet Transmission',
    baseline: 1620,
    features: [
      { lambdaUm: 1.9, label: 'H₂O', depth: 58, color: '#38bdf8' },
      { lambdaUm: 4.3, label: 'CO₂', depth: 85, color: '#f59e0b' },
      { lambdaUm: 11.2, label: 'Cloud Haze', depth: 40, color: '#fb923c' },
    ],
  },
  wasp39b_target: {
    unit: 'ppm',
    modeLabel: 'Photochemical Transmission Spectrum',
    baseline: 21400,
    features: [
      { lambdaUm: 1.4, label: 'H₂O', depth: 340, color: '#38bdf8' },
      { lambdaUm: 4.05, label: 'SO₂ UV-Chem', depth: 290, color: '#2fdbc4' },
      { lambdaUm: 4.3, label: 'CO₂', depth: 420, color: '#f59e0b' },
      { lambdaUm: 4.7, label: 'CO', depth: 180, color: '#fb7185' },
    ],
  },
  wasp96b: {
    unit: 'ppm',
    modeLabel: 'Water Vapor Transmission Survey',
    baseline: 14200,
    features: [
      { lambdaUm: 1.4, label: 'H₂O', depth: 360, color: '#38bdf8' },
      { lambdaUm: 1.9, label: 'H₂O', depth: 310, color: '#38bdf8' },
      { lambdaUm: 2.7, label: 'H₂O', depth: 270, color: '#60a5fa' },
    ],
  },
  carina: {
    unit: 'MJy/sr',
    modeLabel: 'Nebula Ionization & PAH Emission',
    baseline: 18.5,
    features: [
      { lambdaUm: 1.87, label: 'Pa-α', depth: -14, color: '#38bdf8' },
      { lambdaUm: 3.3, label: 'PAH 3.3', depth: -11, color: '#f59e0b' },
      { lambdaUm: 4.7, label: 'H₂ Jet', depth: -16, color: '#2fdbc4' },
      { lambdaUm: 11.3, label: 'PAH 11.3', depth: -22, color: '#fb7185' },
    ],
  },
  smacs0723: {
    unit: 'µJy',
    modeLabel: 'High-Redshift Lensed Galaxy SED',
    baseline: 1.8,
    features: [
      { lambdaUm: 1.5, label: 'Ly-α (z>10)', depth: -1.1, color: '#fb7185' },
      { lambdaUm: 3.56, label: '[O III]', depth: -1.5, color: '#2fdbc4' },
      { lambdaUm: 4.44, label: 'H-α Redshift', depth: -1.3, color: '#f59e0b' },
    ],
  },
  pillars: {
    unit: 'MJy/sr',
    modeLabel: 'Mid-IR PAH & Cold Dust Continuum',
    baseline: 24.0,
    features: [
      { lambdaUm: 7.7, label: 'PAH 7.7', depth: -19, color: '#f59e0b' },
      { lambdaUm: 11.3, label: 'PAH 11.3', depth: -24, color: '#fb7185' },
      { lambdaUm: 15.0, label: 'Warm Dust', depth: -28, color: '#a855f7' },
    ],
  },
  m87jet: {
    unit: 'mJy',
    modeLabel: 'Synchrotron Jet & Torus Spectrum',
    baseline: 42.0,
    features: [
      { lambdaUm: 5.6, label: 'Synchrotron', depth: -18, color: '#38bdf8' },
      { lambdaUm: 10.0, label: 'Silicate Torus', depth: -26, color: '#f59e0b' },
      { lambdaUm: 15.5, label: '[Ne III]', depth: -21, color: '#a855f7' },
    ],
  },
  jupiter_aurora: {
    unit: 'kR',
    modeLabel: 'Polar H₃⁺ Aurora & CH₄ Bands',
    baseline: 120.0,
    features: [
      { lambdaUm: 2.12, label: 'H₃⁺ Aurora', depth: -95, color: '#2fdbc4' },
      { lambdaUm: 3.23, label: 'CH₄ Dark', depth: 75, color: '#f59e0b' },
      { lambdaUm: 10.5, label: 'NH₃ Cloud', depth: 55, color: '#38bdf8' },
    ],
  },
  halley_target: {
    unit: 'mJy',
    modeLabel: 'Coma Volatiles (H₂O / CO₂ / Silicate Dust)',
    baseline: 36.0,
    features: [
      { lambdaUm: 2.7, label: 'H₂O Ice/Gas', depth: -28, color: '#38bdf8' },
      { lambdaUm: 4.26, label: 'CO₂ Plume', depth: -34, color: '#2fdbc4' },
      { lambdaUm: 10.0, label: 'Silicate Peak', depth: -24, color: '#fbbf24' },
    ],
  },
  voyager1_target: {
    unit: 'µJy',
    modeLabel: 'Interstellar Medium Dust & Thermal RTG Signature',
    baseline: 4.2,
    features: [
      { lambdaUm: 7.7, label: 'LISM Dust', depth: -2.1, color: '#38bdf8' },
      { lambdaUm: 10.8, label: 'RTG Thermal', depth: -3.4, color: '#f59e0b' },
      { lambdaUm: 18.0, label: 'Silicate Grain', depth: -1.9, color: '#a855f7' },
    ],
  },
  saturn_target: {
    unit: 'MJy/sr',
    modeLabel: 'Crystalline Ring Ice & Stratospheric Hydrocarbons',
    baseline: 48.0,
    features: [
      { lambdaUm: 2.0, label: 'H₂O Ring Ice', depth: 26, color: '#38bdf8' },
      { lambdaUm: 3.23, label: 'CH₄ Band', depth: 30, color: '#f59e0b' },
      { lambdaUm: 7.7, label: 'C₂H₆ / CH₄', depth: -22, color: '#2fdbc4' },
    ],
  },
  orion_m42_target: {
    unit: 'MJy/sr',
    modeLabel: 'Orion Bar PDR Ionization & PAH Aromatics',
    baseline: 28.0,
    features: [
      { lambdaUm: 1.87, label: 'Pa-α', depth: -20, color: '#38bdf8' },
      { lambdaUm: 3.35, label: 'PAH 3.3', depth: -26, color: '#f59e0b' },
      { lambdaUm: 4.7, label: 'H₂ Shock', depth: -24, color: '#2fdbc4' },
      { lambdaUm: 11.3, label: 'PAH 11.3', depth: -31, color: '#fb7185' },
    ],
  },
  milkyway_core_target: {
    unit: 'mJy',
    modeLabel: 'Galactic Center Dust Extinction & Sgr A* Flare',
    baseline: 64.0,
    features: [
      { lambdaUm: 2.16, label: 'Br-γ Core', depth: -32, color: '#fbbf24' },
      { lambdaUm: 4.44, label: 'Sgr A* NIR', depth: -44, color: '#2fdbc4' },
      { lambdaUm: 9.7, label: 'Silicate Dip', depth: 42, color: '#fb7185' },
    ],
  },
};

interface JWSTLiveViewfinderProps {
  initialTargetId?: string;
  initialImageUrl?: string | null;
  onClose: () => void;
  onLaunch4DFeed?: (target: ScienceObservationTarget, wavelengthUm: number) => void;
}

export const JWSTLiveViewfinder: React.FC<JWSTLiveViewfinderProps> = ({
  initialTargetId,
  initialImageUrl = null,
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
  const [showSpectralOverlay, setShowSpectralOverlay] = useState<boolean>(true);
  const [showMicroshutters, setShowMicroshutters] = useState<boolean>(false);
  const [showGuider, setShowGuider] = useState<boolean>(true);
  const [showSpikes, setShowSpikes] = useState<boolean>(true);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [showViewportHud, setShowViewportHud] = useState<boolean>(true);
  const [opticalViewMode, setOpticalViewMode] = useState<'ORBITAL' | 'HIGH_MAG'>('HIGH_MAG');
  const [transitionSeq, setTransitionSeq] = useState<number>(0);
  const [cameraVantage, setCameraVantage] = useState<CameraVantage>('DEFAULT');
  const [vantageSeq, setVantageSeq] = useState<number>(0);
  const [panNudge, setPanNudge] = useState<{ dx: number; dy: number; dz: number; seq: number } | undefined>(
    undefined
  );
  const [camPos, setCamPos] = useState<CameraPositionReadout>({ x: 0, y: 0, z: 4.1, dist: 4.1 });
  const [lodMode, setLodMode] = useState<'AUTO' | LODLevel>('AUTO');
  const [perfStats, setPerfStats] = useState<ViewportPerfStats>({
    fps: 60,
    frameTimeMs: 16.7,
    p95FrameTimeMs: 16.7,
    droppedFrames: 0,
    lodLevel: 'ULTRA',
    pixelRatio: 1,
    particleRatio: 1,
    autoDownsampled: false,
  });
  const [spectralPhase, setSpectralPhase] = useState<number>(0);
  const [expSec, setExpSec] = useState<number>(activeTarget.expCurrentSec);

  // Real-time NASA / SDO / EPIC Optical Plate Ingestion
  const { bundle: imageryBundle, loading: imageryLoading, refresh: refreshImagery } = useLiveImagery(
    activeTarget.catalogId || activeTarget.id
  );
  const [plateMode, setPlateMode] = useState<'4d' | 'fused' | 'real'>(
    initialImageUrl ? 'fused' : '4d'
  );
  const [selectedRealPlateUrl, setSelectedRealPlateUrl] = useState<string | null>(initialImageUrl);
  const [plateBlend, setPlateBlend] = useState<number>(initialImageUrl ? 0.65 : 0.45);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const availablePlates: IngestedSpaceImage[] = [
    ...(imageryBundle?.targetImages || []),
    ...(imageryBundle?.liveFeeds || []),
  ];

  const activePlateUrl =
    selectedRealPlateUrl ||
    imageryBundle?.targetImages?.[0]?.imageUrl ||
    imageryBundle?.liveFeeds?.[0]?.imageUrl ||
    null;

  const effectiveRealBlend =
    plateMode === '4d' ? 0 : plateMode === 'real' ? 0.96 : plateBlend;

  const triggerNudge = (dx: number, dy: number, dz: number) => {
    setPanNudge((prev) => ({
      dx,
      dy,
      dz,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const selectVantage = (vantage: CameraVantage) => {
    setCameraVantage(vantage);
    setVantageSeq((n) => n + 1);
  };

  const cycleLodMode = () => {
    const tiers: Array<'AUTO' | LODLevel> = ['AUTO', 'ULTRA', 'HIGH', 'BALANCED', 'ECO'];
    setLodMode((curr) => tiers[(tiers.indexOf(curr) + 1) % tiers.length]);
  };

  // Sync active filter, default wavelength, & re-trigger smooth 3D-to-Target camera transition when target changes
  useEffect(() => {
    setActiveFilter(activeTarget.filters[0]);
    setWavelengthUm(activeTarget.defaultWavelengthUm);
    setExpSec(activeTarget.expCurrentSec);
    setOpticalViewMode('HIGH_MAG');
    setCameraVantage('DEFAULT');
    setTransitionSeq((n) => n + 1);
    if (!initialImageUrl) {
      setSelectedRealPlateUrl(null);
    }
  }, [activeTarget, initialImageUrl]);

  // Keyboard WASD / Arrow real-time camera position navigation inside viewfinder
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerNudge(-0.5, 0, 0);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerNudge(0.5, 0, 0);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') triggerNudge(0, 0.45, 0);
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') triggerNudge(0, -0.45, 0);
      else if (e.key === 'e' || e.key === 'E' || e.key === '=') triggerNudge(0, 0, 0.7);
      else if (e.key === 'q' || e.key === 'Q' || e.key === '-') triggerNudge(0, 0, -0.7);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Exposure timer & 4D live spectral modulation loop
  useEffect(() => {
    const interval = setInterval(() => {
      setExpSec((prev) => (prev >= activeTarget.expTotalSec ? 0 : prev + 1));
    }, 1000);
    const specTimer = setInterval(() => {
      setSpectralPhase((p) => (p + 0.18) % (Math.PI * 20));
    }, 120);
    return () => {
      clearInterval(interval);
      clearInterval(specTimer);
    };
  }, [activeTarget]);

  const expPct = Math.min(100, (expSec / activeTarget.expTotalSec) * 100);
  const spectralBandLabel =
    wavelengthUm < 1.5
      ? 'Visible-NIR Edge'
      : wavelengthUm < 5.0
      ? 'Near-Infrared (NIRCam / NIRSpec)'
      : 'Mid-Infrared Dust-Penetrating (MIRI)';

  const spectralProfile =
    TARGET_SPECTRAL_PROFILES[activeTarget.id] || TARGET_SPECTRAL_PROFILES.k218b_target;

  const renderSpectralCard = (floatingDesktop: boolean) => {
    const svgW = 260;
    const svgH = 62;
    const minUm = 0.6;
    const maxUm = 28.0;
    const toX = (um: number) => ((um - minUm) / (maxUm - minUm)) * svgW;

    const evalSpectrum = (um: number) => {
      let val = spectralProfile.baseline;
      for (const f of spectralProfile.features) {
        const width = Math.max(0.45, f.lambdaUm * 0.14);
        const g = Math.exp(-Math.pow((um - f.lambdaUm) / width, 2));
        const mod = 1 + 0.08 * Math.sin(spectralPhase + um * 0.9);
        val -= f.depth * g * mod;
      }
      val += spectralProfile.baseline * 0.015 * Math.sin(spectralPhase * 1.4 + um * 2.3);
      return val;
    };

    const samples: Array<{ x: number; y: number; val: number }> = [];
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i <= 52; i++) {
      const um = minUm + (i / 52) * (maxUm - minUm);
      const val = evalSpectrum(um);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      samples.push({ x: toX(um), y: 0, val });
    }
    const span = Math.max(maxVal - minVal, 1e-3);
    const pointsStr = samples
      .map((pt) => {
        const ny = svgH - 8 - ((pt.val - minVal) / span) * (svgH - 18);
        return `${pt.x.toFixed(1)},${ny.toFixed(1)}`;
      })
      .join(' ');

    const cursorX = toX(wavelengthUm);
    const activeFlux = evalSpectrum(wavelengthUm);
    const nearestBand = spectralProfile.features.reduce((best, curr) =>
      Math.abs(curr.lambdaUm - wavelengthUm) < Math.abs(best.lambdaUm - wavelengthUm)
        ? curr
        : best
    );

    return (
      <div
        className={
          floatingDesktop
            ? 'hidden md:block pointer-events-auto absolute bottom-3 right-3 w-[276px] bg-bg/92 border border-signal/40 rounded p-2 shadow-xl'
            : 'md:hidden mx-3 my-2 bg-bg/95 border border-signal/40 rounded-lg p-2.5 shadow-md'
        }
      >
        <div className="flex items-center justify-between text-[9px] mb-1">
          <span className="font-bold text-signal uppercase tracking-wider flex items-center gap-1">
            <Activity className="w-3 h-3" />
            4D Spectral Projection
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-flare font-bold tabular-nums">
              {activeFlux.toFixed(spectralProfile.baseline < 30 ? 2 : 0)} {spectralProfile.unit}
            </span>
            <button
              type="button"
              onClick={() => setShowSpectralOverlay(false)}
              className="p-0.5 rounded hover:bg-raised text-muted hover:text-fg"
              title="Minimize 4D Spectral Projection"
              aria-label="Minimize 4D Spectral Projection"
            >
              <Minimize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="text-[9px] text-muted truncate mb-1">{spectralProfile.modeLabel}</div>

        <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} className="w-full overflow-visible">
          {spectralProfile.features.map((f) => {
            const fx = toX(f.lambdaUm);
            return (
              <g key={f.label}>
                <line
                  x1={fx}
                  y1={6}
                  x2={fx}
                  y2={svgH - 4}
                  stroke={f.color}
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                  opacity="0.7"
                />
                <text x={Math.min(svgW - 34, Math.max(2, fx - 12))} y={9} fill={f.color} fontSize="7.5">
                  {f.label}
                </text>
              </g>
            );
          })}
          <polyline fill="none" stroke="#2fdbc4" strokeWidth="1.6" points={pointsStr} />
          <line x1={cursorX} y1={0} x2={cursorX} y2={svgH} stroke="#e3a23b" strokeWidth="1.4" />
          <circle cx={cursorX} cy={svgH / 2} r="2.6" fill="#e3a23b" />
        </svg>

        <div className="flex items-center justify-between text-[8.5px] text-muted mt-0.5 border-t border-line/60 pt-1">
          <span>0.6 µm</span>
          <span className="text-fg font-semibold truncate px-1">
            Nearest: {nearestBand.label} ({nearestBand.lambdaUm}µm)
          </span>
          <span>28 µm</span>
        </div>
      </div>
    );
  };

  if (isMinimized) {
    return (
      <div className="pointer-events-auto fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-flare/50 bg-surface/96 px-3 py-2 shadow-2xl font-mono text-xs text-fg max-w-[calc(100vw-24px)]">
        <Camera className="w-4 h-4 text-flare shrink-0" />
        <div className="min-w-0">
          <div className="font-bold text-flare truncate max-w-[155px] sm:max-w-[220px]">
            {activeTarget.name}
          </div>
          <div className="text-[10px] text-muted tabular-nums">
            λ={wavelengthUm.toFixed(2)}µm · {perfStats.fps} FPS
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-10 sm:min-h-8 px-2.5 rounded-lg bg-flare/20 hover:bg-flare/30 text-flare font-bold flex items-center gap-1 shrink-0"
          title="Restore JWST 4D Optical Viewfinder"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Expand</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center rounded-lg hover:bg-raised text-muted hover:text-fg shrink-0"
          aria-label="Close viewfinder"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4 bg-black/85">
      <div className="relative flex flex-col w-full max-w-5xl max-h-[95dvh] border border-line bg-surface rounded-lg shadow-2xl overflow-y-auto font-mono">
        {/* 1. HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-line bg-bg sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-flare shrink-0" />
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-flare tracking-wider uppercase flex flex-wrap items-center gap-1.5">
                <span className="truncate">JWST 4D OPTICAL VIEWFINDER</span>
                <span className="text-[10px] text-signal font-semibold tabular-nums">
                  λ({wavelengthUm.toFixed(2)}µm)
                </span>
              </h2>
              <p className="text-[10px] text-muted hidden sm:block">
                Drag to orbit · Right-drag or WASD/Arrows to move camera · Double-click any feature to target
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleLodMode}
              className={`min-h-10 sm:min-h-8 px-2 text-[10px] rounded border font-bold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums ${
                perfStats.fps >= 55
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : perfStats.fps >= 40
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  : 'border-rose-400/50 bg-rose-500/15 text-rose-300'
              }`}
              title={`60 FPS Target Monitor · ${perfStats.frameTimeMs.toFixed(1)}ms avg · p95 ${perfStats.p95FrameTimeMs.toFixed(1)}ms · Click to cycle AUTO / ULTRA / HIGH / BALANCED / ECO`}
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span>{perfStats.fps} FPS</span>
              <span className="text-muted font-normal hidden sm:inline">
                ({lodMode === 'AUTO' ? `AUTO${perfStats.autoDownsampled ? ' ↓' : ''} ${perfStats.lodLevel}` : perfStats.lodLevel})
              </span>
            </button>

            {onLaunch4DFeed && (
              <button
                type="button"
                onClick={() => {
                  onLaunch4DFeed(activeTarget, wavelengthUm);
                  onClose();
                }}
                className="min-h-10 sm:min-h-8 px-2.5 sm:px-3 text-xs bg-signal text-signal-ink font-bold rounded hover:bg-signal/90 transition-colors flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0"
                title="Slew 3D Universe Camera to Target & Stream Live 4D Imagery Feed"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Live 4D Target Feed</span>
                <span className="sm:hidden">4D Feed</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center text-muted hover:text-fg hover:bg-raised transition-colors rounded border border-line/60 shrink-0"
              title="Minimize Viewfinder"
              aria-label="Minimize viewfinder"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center text-muted hover:text-fg hover:bg-raised transition-colors rounded border border-line/60 shrink-0"
              aria-label="Close viewfinder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. TARGET & INSTRUMENT FILTER BAR (Mobile-safe: zero truncation overflow) */}
        <div className="px-3 sm:px-4 py-2 bg-bg/80 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Target className="w-4 h-4 text-flare shrink-0" />
            <span className="text-muted text-[11px] shrink-0">TARGET:</span>
            <select
              value={activeTarget.id}
              onChange={(e) => {
                const found = OBSERVATION_SCHEDULE.find((t) => t.id === e.target.value);
                if (found) setActiveTarget(found);
              }}
              className="w-full min-w-0 bg-raised border border-line text-fg px-2.5 py-1.5 text-xs rounded focus:outline-none focus:border-flare font-bold"
            >
              {OBSERVATION_SCHEDULE.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.instrument})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap text-[11px] pb-0.5 sm:pb-0">
            <span className="text-muted shrink-0">FILTER:</span>
            {activeTarget.filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setActiveFilter(f);
                  setWavelengthUm(parseWavelengthFromFilter(f, activeTarget.defaultWavelengthUm));
                }}
                className={`min-h-8 sm:min-h-7 px-2.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                  activeFilter === f
                    ? 'bg-flare text-flare-ink font-bold'
                    : 'bg-surface hover:bg-raised text-muted border border-line/50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* 3. MAIN 4D WEBGL DETECTOR VIEWPORT (Clean non-overlapping corner HUD + mobile toggleable) */}
        <div className="relative h-[32vh] sm:h-[42vh] min-h-[220px] max-h-[48vh] shrink-0 bg-[#020409] overflow-hidden">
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
            lodMode={lodMode}
            opticalViewMode={opticalViewMode}
            transitionSeq={transitionSeq}
            cameraVantage={cameraVantage}
            vantageSeq={vantageSeq}
            panNudge={panNudge}
            realImageUrl={activePlateUrl}
            realImageBlend={effectiveRealBlend}
            onPerformanceUpdate={setPerfStats}
            onCameraMove={setCamPos}
          />

          {/* Compact Corner HUD Stamps (Never collide on narrow phones) */}
          {showViewportHud && (
            <>
              <div className="pointer-events-none absolute top-2 left-2 max-w-[46%] bg-bg/92 border border-line px-2 py-1 rounded text-[9.5px] space-y-0.5 shadow-lg">
                <div className="text-flare font-bold flex items-center gap-1 truncate">
                  <Camera className="w-3 h-3 shrink-0" />
                  <span className="truncate">{activeTarget.instrument.toUpperCase()} BORESIGHT</span>
                </div>
                <div className="text-muted text-[9px] truncate tabular-nums">
                  {activeTarget.ra} · {activeTarget.dec}
                </div>
                <div className="text-fg text-[9px] hidden sm:block truncate tabular-nums">
                  DIST: {activeTarget.distance} · CAM [{camPos.x.toFixed(1)}, {camPos.y.toFixed(1)}, {camPos.z.toFixed(1)}]
                </div>
              </div>

              <div className="pointer-events-none absolute top-2 right-2 max-w-[46%] bg-bg/92 border border-line px-2 py-1 rounded text-[9.5px] text-right space-y-0.5 shadow-lg">
                <div className="text-signal font-bold truncate">{activeFilter}</div>
                <div className="text-muted text-[9px] tabular-nums">
                  EXP {expSec}s/{activeTarget.expTotalSec}s
                </div>
                <div className="w-20 sm:w-28 bg-line h-1 rounded-full overflow-hidden ml-auto">
                  <div className="bg-signal h-full transition-all duration-300" style={{ width: `${expPct}%` }} />
                </div>
              </div>
            </>
          )}

          {/* Clean single bottom-left button to show/hide viewport HUD overlays */}
          <button
            type="button"
            onClick={() => setShowViewportHud((v) => !v)}
            className="absolute bottom-2 left-2 px-2 py-1 rounded border border-line bg-bg/92 text-[10px] text-muted hover:text-fg flex items-center gap-1 shadow"
            title={showViewportHud ? 'Hide viewport HUD overlays' : 'Show viewport HUD overlays'}
          >
            {showViewportHud ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{showViewportHud ? 'Hide HUD' : 'HUD'}</span>
          </button>

          {/* Desktop/Tablet Floating Spectral Projection (Hidden on mobile so nebula stays clear) */}
          {showViewportHud && showSpectralOverlay && renderSpectralCard(true)}
        </div>

        {/* 3.1 REAL NASA / SDO / EPIC IMAGERY INGESTION STRIP */}
        <div className="px-3 sm:px-4 py-2 bg-bg/95 border-t border-line space-y-2 text-[10px] shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap">
              <span className="text-signal font-bold uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Layers className="w-3 h-3" />
                Optical Plate:
              </span>
              {(
                [
                  { id: '4d', label: '4D WebGL' },
                  { id: 'fused', label: 'Fused Plate + 4D' },
                  { id: 'real', label: 'Real NASA Plate' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPlateMode(m.id)}
                  className={`min-h-8 sm:min-h-6 px-2 rounded border transition-colors whitespace-nowrap shrink-0 ${
                    plateMode === m.id
                      ? 'border-signal bg-signal/20 text-signal font-bold'
                      : 'border-line bg-surface text-muted hover:text-fg'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {plateMode === 'fused' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-muted">Blend:</span>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.05}
                    value={plateBlend}
                    onChange={(e) => setPlateBlend(parseFloat(e.target.value))}
                    className="w-20 accent-signal cursor-pointer"
                    aria-label="Real NASA optical plate fusion blend"
                  />
                  <span className="text-signal font-bold tabular-nums w-8">
                    {Math.round(plateBlend * 100)}%
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={refreshImagery}
                disabled={imageryLoading}
                className="min-h-8 sm:min-h-6 px-2 rounded border border-line bg-surface hover:bg-raised text-muted hover:text-fg flex items-center gap-1 whitespace-nowrap"
                title="Refresh NASA / SDO real imagery plates"
              >
                <RefreshCw className={`w-3 h-3 text-flare ${imageryLoading ? 'animate-spin' : ''}`} />
                <span>{imageryLoading ? 'Syncing' : 'Ingest Live'}</span>
              </button>
            </div>
          </div>

          {availablePlates.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {availablePlates.slice(0, 10).map((plate) => {
                const isActivePlate = activePlateUrl === plate.imageUrl && plateMode !== '4d';
                const failed = failedThumbIds[plate.id];
                return (
                  <button
                    key={plate.id}
                    type="button"
                    onClick={() => {
                      setSelectedRealPlateUrl(plate.imageUrl);
                      if (plateMode === '4d') setPlateMode('fused');
                    }}
                    className={`flex items-center gap-2 p-1 pr-2 rounded border transition-colors shrink-0 max-w-[200px] ${
                      isActivePlate
                        ? 'border-flare bg-flare/15 text-fg'
                        : 'border-line bg-surface/80 text-muted hover:text-fg'
                    }`}
                    title={plate.title}
                  >
                    <div className="w-9 h-7 rounded overflow-hidden bg-black shrink-0 border border-line/60 flex items-center justify-center">
                      {!failed ? (
                        <img
                          src={plate.imageUrl}
                          alt={plate.title}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedThumbIds((p) => ({ ...p, [plate.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-muted" />
                      )}
                    </div>
                    <div className="min-w-0 text-left">
                      <div className="text-[9px] text-signal truncate">{plate.instrument}</div>
                      <div className="text-[10px] font-semibold truncate">{plate.title}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 3.2 DEDICATED HORIZONTAL OVERLAY & 3D-TO-TARGET TOOLBAR (Never blocks WebGL canvas on mobile!) */}
        <div className="px-3 py-2 bg-bg/95 border-t border-line flex items-center gap-1.5 overflow-x-auto text-[10px] shrink-0">
          <button
            type="button"
            onClick={() => {
              setOpticalViewMode((m) => (m === 'HIGH_MAG' ? 'ORBITAL' : 'HIGH_MAG'));
              setTransitionSeq((n) => n + 1);
            }}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
              opticalViewMode === 'HIGH_MAG'
                ? 'border-flare bg-flare/15 text-flare font-bold'
                : 'border-signal bg-signal/15 text-signal font-bold'
            }`}
            title="Smooth 3D-to-Target camera transition between wide orbital perspective and high-magnification optical lock"
          >
            <ZoomIn className="w-3 h-3" />
            {opticalViewMode === 'HIGH_MAG' ? '3D-to-Target: High-Mag' : '3D-to-Target: Orbital'}
          </button>
          <button
            type="button"
            onClick={() => setShowSpectralOverlay((p) => !p)}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showSpectralOverlay
                ? 'border-signal bg-signal/15 text-signal font-bold'
                : 'border-line bg-surface text-muted'
            }`}
          >
            <Activity className="w-3 h-3" />
            4D Spectrum
          </button>
          <button
            type="button"
            onClick={() => setShowSpacetimeGrid((p) => !p)}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showSpacetimeGrid
                ? 'border-signal bg-signal/15 text-signal font-bold'
                : 'border-line bg-surface text-muted'
            }`}
          >
            <Grid3X3 className="w-3 h-3" />
            4D Grid
          </button>
          <button
            type="button"
            onClick={() => setShowSpikes((p) => !p)}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showSpikes
                ? 'border-flare bg-flare/15 text-flare font-bold'
                : 'border-line bg-surface text-muted'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            6-Spike Optics
          </button>
          <button
            type="button"
            onClick={() => setShowGuider((p) => !p)}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors whitespace-nowrap shrink-0 ${
              showGuider
                ? 'border-signal bg-signal/15 text-signal font-bold'
                : 'border-line bg-surface text-muted'
            }`}
          >
            FGS Guider
          </button>
          <button
            type="button"
            onClick={() => setShowMicroshutters((p) => !p)}
            className={`min-h-9 sm:min-h-7 px-2.5 rounded border transition-colors whitespace-nowrap shrink-0 ${
              showMicroshutters
                ? 'border-signal bg-signal/15 text-signal font-bold'
                : 'border-line bg-surface text-muted'
            }`}
          >
            Microshutters
          </button>
        </div>

        {/* Mobile Inline Spectral Projection (cleanly below canvas, zero overlap) */}
        {showSpectralOverlay && renderSpectralCard(false)}

        {/* 3.5 REAL-TIME CAMERA POSITION, VANTAGE & TARGETING BAR */}
        <div className="px-4 py-2 bg-surface border-t border-line flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted font-bold uppercase tracking-wider flex items-center gap-1 mr-1">
              <Crosshair className="w-3 h-3 text-signal" />
              Vantage:
            </span>
            {([
              { id: 'DEFAULT', label: '3/4 Default' },
              { id: 'FRONT', label: 'Front' },
              { id: 'SIDE', label: 'Side' },
              { id: 'POLAR', label: 'Polar' },
              { id: 'CLOSE', label: 'Close-Up' },
            ] as Array<{ id: CameraVantage; label: string }>).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => selectVantage(v.id)}
                className={`px-2 py-0.5 rounded border transition-colors ${
                  cameraVantage === v.id
                    ? 'border-signal bg-signal/15 text-signal font-bold'
                    : 'border-line bg-bg text-muted hover:text-fg'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted font-bold uppercase tracking-wider">Move Position:</span>
            <button
              type="button"
              onClick={() => triggerNudge(-0.5, 0, 0)}
              className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
              title="Pan Left (A / ←)"
            >
              <ArrowLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => triggerNudge(0, 0.45, 0)}
              className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
              title="Pan Up (W / ↑)"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => triggerNudge(0, -0.45, 0)}
              className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
              title="Pan Down (S / ↓)"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => triggerNudge(0.5, 0, 0)}
              className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
              title="Pan Right (D / →)"
            >
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => triggerNudge(0, 0, 0.7)}
              className="px-1.5 py-0.5 rounded bg-bg hover:bg-raised border border-line text-signal flex items-center gap-0.5 font-bold"
              title="Dolly Closer (E / +)"
            >
              <ZoomIn className="w-3 h-3" />
              In
            </button>
            <button
              type="button"
              onClick={() => triggerNudge(0, 0, -0.7)}
              className="px-1.5 py-0.5 rounded bg-bg hover:bg-raised border border-line text-muted hover:text-fg flex items-center gap-0.5 font-bold"
              title="Dolly Back (Q / -)"
            >
              <ZoomOut className="w-3 h-3" />
              Out
            </button>
            <button
              type="button"
              onClick={() => selectVantage('DEFAULT')}
              className="px-1.5 py-0.5 rounded bg-bg hover:bg-raised border border-line text-flare flex items-center gap-0.5 font-bold"
              title="Recenter Target"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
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
