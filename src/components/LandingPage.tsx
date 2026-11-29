import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Menu,
  X,
  Orbit,
  ChevronDown,
  Github,
  Mail,
  BriefcaseBusiness,
} from 'lucide-react';
import { AETHEROS_FAQ_ITEMS } from '../data/faq.js';
import { FitsPixelPreview } from './FitsPixelPreview';
import heroJwstImg from '../assets/images/landing_hero_jwst_1795865209144.jpg';
import milkyWayImg from '../assets/images/landing_milkyway_spiral_1795865211106.jpg';
import voyagerImg from '../assets/images/landing_voyager_interstellar_1795865212031.jpg';

export interface SpaceWebsiteEntry {
  id: string;
  name: string;
  organization: string;
  category: 'nasa' | 'telemetry' | 'agencies';
  url: string;
  domain: string;
  description: string;
}

const SPACE_WEBSITES: SpaceWebsiteEntry[] = [
  {
    id: 'nasa-main',
    name: 'NASA Official Portal',
    organization: 'NASA',
    category: 'nasa',
    url: 'https://www.nasa.gov/',
    domain: 'nasa.gov',
    description:
      'Official National Aeronautics and Space Administration hub for active missions, Artemis updates, Earth science, and breaking discoveries.',
  },
  {
    id: 'nasa-webb',
    name: 'James Webb Space Telescope',
    organization: 'NASA Science',
    category: 'nasa',
    url: 'https://science.nasa.gov/mission/webb/',
    domain: 'science.nasa.gov',
    description:
      'Official NASA Webb mission headquarters covering infrared imaging releases, exoplanet spectroscopy, and L2 observatory status.',
  },
  {
    id: 'nasa-eyes',
    name: 'NASA Eyes on the Solar System',
    organization: 'NASA JPL',
    category: 'telemetry',
    url: 'https://eyes.nasa.gov/apps/solar-system/',
    domain: 'eyes.nasa.gov',
    description:
      'Interactive 3D Solar System and spacecraft visualisation from NASA’s Jet Propulsion Laboratory.',
  },
  {
    id: 'nasa-dsn',
    name: 'Deep Space Network Now',
    organization: 'NASA JPL',
    category: 'telemetry',
    url: 'https://eyes.nasa.gov/apps/dsn-now/dsn.html',
    domain: 'eyes.nasa.gov/dsn-now',
    description:
      'Public status view of Goldstone, Madrid, and Canberra Deep Space Network antennas and selected spacecraft links.',
  },
  {
    id: 'nasa-voyager',
    name: 'Voyager Interstellar Mission',
    organization: 'NASA JPL',
    category: 'nasa',
    url: 'https://voyager.jpl.nasa.gov/',
    domain: 'voyager.jpl.nasa.gov',
    description:
      'Mission odometer, heliopause science background, and Golden Record archive for Voyager 1 and Voyager 2.',
  },
  {
    id: 'noaa-swpc',
    name: 'Space Weather Prediction Center',
    organization: 'NOAA / NASA',
    category: 'telemetry',
    url: 'https://www.swpc.noaa.gov/',
    domain: 'swpc.noaa.gov',
    description:
      'Real-time solar X-ray flare monitors, coronal mass ejection forecasts, solar wind speed, and planetary geomagnetic Kp indices.',
  },
  {
    id: 'stsci',
    name: 'Space Telescope Science Institute',
    organization: 'STScI',
    category: 'agencies',
    url: 'https://www.stsci.edu/',
    domain: 'stsci.edu',
    description:
      'Science operations center for JWST and Hubble, hosting MAST spectroscopic archives and observation schedules.',
  },
  {
    id: 'jpl-horizons',
    name: 'JPL Horizons Ephemeris System',
    organization: 'NASA JPL',
    category: 'telemetry',
    url: 'https://ssd.jpl.nasa.gov/horizons/',
    domain: 'ssd.jpl.nasa.gov',
    description:
      'Precision Solar System dynamics service providing osculating Keplerian elements and state vectors for comets, asteroids, and probes.',
  },
  {
    id: 'esa-main',
    name: 'European Space Agency',
    organization: 'ESA',
    category: 'agencies',
    url: 'https://www.esa.int/',
    domain: 'esa.int',
    description:
      'European astrophysics missions including Gaia Milky Way astrometry, Euclid dark-matter mapping, and Webb collaboration updates.',
  },
  {
    id: 'esa-webb',
    name: 'ESA / Webb Image Archive',
    organization: 'ESA / NASA / CSA',
    category: 'agencies',
    url: 'https://esawebb.org/',
    domain: 'esawebb.org',
    description:
      'Full-resolution calibrated infrared image releases, FITS downloads, and nebula comparisons from the Webb collaboration.',
  },
  {
    id: 'nasa-apod',
    name: 'Astronomy Picture of the Day',
    organization: 'NASA / MTU',
    category: 'nasa',
    url: 'https://apod.nasa.gov/apod/astropix.html',
    domain: 'apod.nasa.gov',
    description:
      'Daily curated image of our cosmos paired with a concise explanation written by professional astronomers.',
  },
  {
    id: 'jaxa-main',
    name: 'JAXA Space Exploration',
    organization: 'JAXA',
    category: 'agencies',
    url: 'https://global.jaxa.jp/',
    domain: 'global.jaxa.jp',
    description:
      'Japan Aerospace Exploration Agency deep-space missions, XRISM X-ray astronomy, and Hayabusa sample-return archives.',
  },
  {
    id: 'nasa-artemis',
    name: 'NASA Artemis (Moon to Mars)',
    organization: 'NASA',
    category: 'nasa',
    url: 'https://www.nasa.gov/humans-in-space/artemis/',
    domain: 'nasa.gov/artemis',
    description:
      'Official NASA portal for Orion crewed lunar missions, Lunar Gateway, Starship HLS, and the sustainable exploration roadmap to Mars.',
  },
  {
    id: 'spacex-main',
    name: 'SpaceX Missions & Starship',
    organization: 'SpaceX',
    category: 'agencies',
    url: 'https://www.spacex.com/',
    domain: 'spacex.com',
    description:
      'Launch manifests, Crew Dragon ISS flights, Artemis lunar programme updates, and interplanetary mission information.',
  },
  {
    id: 'nzsa-mbie',
    name: 'New Zealand Space Agency',
    organization: 'NZ Space Agency',
    category: 'agencies',
    url: 'https://www.mbie.govt.nz/science-and-technology/space/',
    domain: 'mbie.govt.nz/space',
    description:
      'Aotearoa New Zealand national space portal covering MethaneSAT climate operations, Māhia Peninsula orbital launches, and NASA partnerships.',
  },
  {
    id: 'rocketlab-nz',
    name: 'Rocket Lab (Māhia NZ & Deep Space)',
    organization: 'Rocket Lab',
    category: 'agencies',
    url: 'https://www.rocketlabusa.com/',
    domain: 'rocketlabusa.com',
    description:
      'Electron orbital launches from Launch Complex 1 on Māhia Peninsula, NZ, plus joint NASA CAPSTONE lunar and ESCAPADE Mars spacecraft.',
  },
];

interface LandingPageProps {
  onEnterObservatory: (preset?: {
    targetId?: string;
    isoDate?: string;
    openViewfinder?: boolean;
    openViewfinderTarget?: string;
  }) => void;
  onOpenAIGuide: () => void;
}

interface MastObservationSummary {
  obsid: number | string | null;
  obs_id: string | null;
  target_name: string | null;
  instrument_name: string | null;
  filters: string | null;
  dataproduct_type: string | null;
  proposal_id: string | number | null;
  proposal_pi: string | null;
  calib_level: number | null;
  dataRights: string | null;
  s_ra: number | null;
  s_dec: number | null;
}
interface FitsHeaderPayload {
  source: string;
  obsid: number;
  productFilename: string;
  productType: string | null;
  productSubGroupDescription: string | null;
  calib_level: number | null;
  dataRights: 'PUBLIC';
  preview: { cards: Array<{ key: string; value: string | number | boolean }>; metadata: Record<string, string | number | boolean>; bytesRead: number; truncated: boolean };
}
interface FitsImagePayload {
  source: string;
  obsid: number;
  productFilename: string;
  dataRights: 'PUBLIC';
  displayNotice: string;
  image: {
    width: number; height: number; previewWidth: number; previewHeight: number;
    bitpix: number; bunit: string | null; extensionName: string | null;
    minimum: number; maximum: number; stretch: string;
    grayscaleBase64: string; bytesRead: number;
    wcs: Record<string, string | number | boolean>;
    centerSkyCoordinate: { raDeg: number; decDeg: number; projection: 'TAN' } | null;
  };
}

interface MastProductsPayload {
  source: string;
  queriedAt: string;
  obsid: number;
  count: number;
  totalPublic: number;
  truncated: boolean;
  products: Array<{ dataURI: string; productFilename: string; productType: string | null; productSubGroupDescription: string | null; calib_level: number | null; dataRights: 'PUBLIC'; size: number | null }>;
}

interface MastSearchPayload {
  source: string;
  queriedAt: string;
  target: string;
  canonicalName: string;
  coordinates: { raDeg: number; decDeg: number };
  radiusArcsec: number;
  count: number;
  observations: MastObservationSummary[];
}


function projectMastObservation(
  raDeg: number,
  decDeg: number,
  centerRaDeg: number,
  centerDecDeg: number,
  radiusArcsec: number
) {
  const deltaRa = ((raDeg - centerRaDeg + 540) % 360) - 180;
  const radiusDeg = radiusArcsec / 3600;
  const x = 50 + (deltaRa * Math.cos(centerDecDeg * Math.PI / 180) / radiusDeg) * 45;
  const y = 50 - ((decDeg - centerDecDeg) / radiusDeg) * 45;
  return { x, y };
}

const PUBLIC_CONTACT_EMAIL = (import.meta.env.VITE_PUBLIC_CONTACT_EMAIL as string | undefined)?.trim();

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterObservatory,
  onOpenAIGuide,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [siteFilter, setSiteFilter] = useState<'all' | 'nasa' | 'telemetry' | 'agencies'>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [galaxyImgFailed, setGalaxyImgFailed] = useState(false);
  const [voyagerImgFailed, setVoyagerImgFailed] = useState(false);
  const [mastTarget, setMastTarget] = useState('M31');
  const [mastSearchLoading, setMastSearchLoading] = useState(false);
  const [mastSearchError, setMastSearchError] = useState<string | null>(null);
  const [mastSearchResults, setMastSearchResults] = useState<MastSearchPayload | null>(null);
  const [mastProducts, setMastProducts] = useState<Record<string, MastProductsPayload>>({});
  const [mastProductsLoading, setMastProductsLoading] = useState<string | null>(null);
  const [mastProductsError, setMastProductsError] = useState<string | null>(null);
  const [fitsHeaderPreviews, setFitsHeaderPreviews] = useState<Record<string, FitsHeaderPayload>>({});
  const [fitsHeaderLoading, setFitsHeaderLoading] = useState<string | null>(null);
  const [fitsHeaderError, setFitsHeaderError] = useState<string | null>(null);
  const [fitsImagePreviews, setFitsImagePreviews] = useState<Record<string, FitsImagePayload>>({});
  const [fitsImageLoading, setFitsImageLoading] = useState<string | null>(null);
  const [fitsImageError, setFitsImageError] = useState<string | null>(null);


  const visibleSites =
    siteFilter === 'all'
      ? SPACE_WEBSITES
      : SPACE_WEBSITES.filter((s) => s.category === siteFilter);

  const handleMastSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMastSearchLoading(true);
    setMastSearchError(null);
    setMastSearchResults(null);
    try {
      const response = await fetch(`/api/observations/search?target=${encodeURIComponent(mastTarget)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || 'The MAST archive search failed.');
      setMastSearchResults(payload as MastSearchPayload);
    } catch (error) {
      setMastSearchError(error instanceof Error ? error.message : 'Unable to search the MAST archive.');
    } finally {
      setMastSearchLoading(false);
    }
  };

  const loadMastProducts = async (obsid: number | string | null) => {
    if (obsid === null) return;
    const key = String(obsid);
    setMastProductsLoading(key);
    setMastProductsError(null);
    try {
      const response = await fetch('/api/observations/' + encodeURIComponent(key) + '/products');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || 'Unable to load public MAST products.');
      setMastProducts((current) => ({ ...current, [key]: payload as MastProductsPayload }));
    } catch (error) {
      setMastProductsError(error instanceof Error ? error.message : 'Unable to load public MAST products.');
    } finally {
      setMastProductsLoading(null);
    }
  };
  const loadFitsHeader = async (obsid: number | string | null, productIndex: number) => {
    if (obsid === null) return;
    const key = String(obsid) + ':' + productIndex;
    setFitsHeaderLoading(key);
    setFitsHeaderError(null);
    try {
      const response = await fetch('/api/observations/' + encodeURIComponent(String(obsid)) + '/products/' + productIndex + '/fits-header');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || 'Unable to preview FITS header.');
      setFitsHeaderPreviews((current) => ({ ...current, [key]: payload as FitsHeaderPayload }));
    } catch (error) {
      setFitsHeaderError(error instanceof Error ? error.message : 'Unable to preview FITS header.');
    } finally {
      setFitsHeaderLoading(null);
    }
  };
  const loadFitsImagePreview = async (obsid: number | string | null, productIndex: number) => {
    if (obsid === null) return;
    const key = String(obsid) + ':' + productIndex;
    setFitsImageLoading(key);
    setFitsImageError(null);
    try {
      const response = await fetch('/api/observations/' + encodeURIComponent(String(obsid)) + '/products/' + productIndex + '/fits-image-preview');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || 'Unable to render FITS image pixels.');
      setFitsImagePreviews((current) => ({ ...current, [key]: payload as FitsImagePayload }));
    } catch (error) {
      setFitsImageError(error instanceof Error ? error.message : 'Unable to render FITS image pixels.');
    } finally {
      setFitsImageLoading(null);
    }
  };
  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-bg text-fg font-sans selection:bg-flare/30 selection:text-fg">
      {/* 1. 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/96">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-10 py-3.5">
          {/* Zone 1: Single wordmark */}
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-fg whitespace-nowrap shrink-0"
          >
            AetherOS
          </a>

          {/* Zone 2: 4 concise single-line nav links (Desktop & Tablet) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium text-muted"
          >
            <a
              href="#capabilities"
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#missions"
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Missions
            </a>
            <button
              type="button"
              onClick={onOpenAIGuide}
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 text-left"
            >
              AI Guide
            </button>
            <a
              href="#portals"
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              NASA &amp; Portals
            </a>
            <a
              href="#faq"
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA + Mobile Drawer Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEnterObservatory()}
              className="min-h-10 sm:min-h-10 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-flare text-flare-ink hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Launch Observatory
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-line bg-surface text-fg"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile & Small Tablet Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-line bg-surface px-4 py-3 space-y-1"
          >
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center px-3 rounded text-sm font-medium text-fg hover:bg-raised"
            >
              Capabilities
            </a>
            <a
              href="#missions"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center px-3 rounded text-sm font-medium text-fg hover:bg-raised"
            >
              Featured Missions
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAIGuide();
              }}
              className="flex w-full min-h-11 items-center px-3 rounded text-sm font-medium text-signal hover:bg-raised text-left"
            >
              Ask AI Space Guide
            </button>
            <a
              href="#portals"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center px-3 rounded text-sm font-medium text-fg hover:bg-raised"
            >
              NASA &amp; Space Portals
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center px-3 rounded text-sm font-medium text-fg hover:bg-raised"
            >
              FAQ &amp; Controls Guide
            </a>
          </nav>
        )}
      </header>

      <main id="top" className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-8 sm:py-12 lg:py-16 space-y-16 sm:space-y-24">
        {/* 2. HERO SECTION */}
        <section className="space-y-8">
          <div role="note" className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs leading-relaxed text-amber-100">
            Independent simulation — not affiliated with NASA, ESA, CSA, or STScI. JWST link, instrument, and optical panels are illustrative; only panels explicitly marked with a public source display external data.
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
                <span>JWST-Inspired Simulation</span>
                <span aria-hidden="true">·</span>
                <span>Barred Spiral Milky Way</span>
                <span aria-hidden="true">·</span>
                <span>Computed Ephemeris</span>
              </div>

              <h1 className="text-[clamp(2.15rem,4vw,3.6rem)] font-bold tracking-tight leading-[1.08] text-fg [text-wrap:balance]">
                Explore the Solar System and Deep Space.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-muted max-w-[60ch]">
                Navigate an interactive 3D cosmos spanning the Solar System, Halley&apos;s Comet,
                Voyager 1, and the Milky Way. Explore modelled infrared visualisations, synthetic
                science tools, computed trajectories, and public space-weather data. Ask the Gemini
                AI guide to navigate the scene or explain astronomy concepts.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onEnterObservatory()}
                  className="min-h-12 px-6 py-3 rounded-lg bg-flare text-flare-ink font-semibold text-sm flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Enter 3D Observatory</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenAIGuide}
                  className="min-h-12 px-5 py-3 rounded-lg border border-line bg-surface hover:bg-raised text-fg font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 text-signal" />
                  <span>Ask AI Space Guide</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[240px] sm:min-h-[340px] rounded-xl overflow-hidden border border-line bg-surface">
                {!heroImgFailed ? (
                  <img
                    src={heroJwstImg}
                    alt="Illustrative JWST-inspired telescope artwork with a gold hexagonal mirror and deep-space background"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover aspect-video lg:aspect-auto"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 bg-raised text-center space-y-2">
                    <Orbit className="w-10 h-10 text-flare" />
                    <span className="text-sm font-semibold text-fg">JWST-Inspired Observatory Concept</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg/85 via-bg/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-fg">Illustrative Sun–Earth L2 Halo Concept</p>
                    <p className="font-mono text-muted tabular-nums">1.50 million km anti-solar · 0.6–28.0 µm optics</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Observatory Overview Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-2 border-t border-line">
            <div className="p-4 rounded-lg bg-surface border border-line">
              <p className="text-xs text-muted">Ephemeris Span</p>
              <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-fg">
                1986–2065
                <span className="text-xs font-normal text-muted ml-1.5">UTC</span>
              </p>
            </div>
            <div className="p-4 rounded-lg bg-surface border border-line">
              <p className="text-xs text-muted">4D Infrared Spectrum</p>
              <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-fg">
                0.6–28.0
                <span className="text-xs font-normal text-muted ml-1.5">µm</span>
              </p>
            </div>
            <div className="p-4 rounded-lg bg-surface border border-line">
              <p className="text-xs text-muted">Solar Galactic Radius</p>
              <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-fg">
                26,670
                <span className="text-xs font-normal text-muted ml-1.5">ly</span>
              </p>
            </div>
            <div className="p-4 rounded-lg bg-surface border border-line">
              <p className="text-xs text-muted">Cross-Device Engine</p>
              <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-fg">
                60 FPS
                <span className="text-xs font-normal text-muted ml-1.5">Auto-LOD</span>
              </p>
            </div>
          </div>
        </section>

        {/* 3. CORE CAPABILITIES & AI NAVIGATOR (ASYMMETRIC BENTO) */}
        <section id="capabilities" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs font-mono text-signal">Observatory Architecture</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
                Built for Phones, Tablets, PCs &amp; Macs
              </h2>
            </div>
            <p className="text-sm text-muted max-w-[46ch]">
              Touch pinch-to-zoom, trackpad gestures, keyboard shortcuts, and voice or text AI navigation work seamlessly across every screen size.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Wide Card 1: Milky Way */}
            <article className="lg:col-span-2 rounded-xl border border-line bg-surface overflow-hidden flex flex-col">
              <div className="relative h-56 sm:h-64 bg-raised overflow-hidden">
                {!galaxyImgFailed ? (
                  <img
                    src={milkyWayImg}
                    alt="Barred spiral Milky Way galaxy showing central stellar bar, four spiral arms, and dust lanes"
                    referrerPolicy="no-referrer"
                    onError={() => setGalaxyImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-muted">
                    Milky Way Barred Spiral Model
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
              </div>

              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted">
                    01. Galactic Kinematics · SBbc Structure
                  </div>
                  <h3 className="text-xl font-semibold text-fg">
                    Authentic Barred Spiral Milky Way &amp; Full Solar System
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">
                    Explore the 27° tilted galactic bar, four logarithmic spiral arms, Orion Spur,
                    Main Asteroid and Kuiper belts, Saturn and Uranus ring systems, Pluto and Charon,
                    and computed Keplerian trajectories from 1986 to 2065.
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onEnterObservatory({ targetId: 'milkyway' })}
                    className="min-h-11 px-4 py-2 rounded-lg border border-line bg-raised hover:bg-bg text-sm font-medium text-fg inline-flex items-center gap-2 transition-colors"
                  >
                    <span>Fly to Milky Way Core</span>
                    <ArrowRight className="w-4 h-4 text-flare" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 2: Voyager 1 */}
            <article className="rounded-xl border border-line bg-surface overflow-hidden flex flex-col">
              <div className="relative h-56 sm:h-64 bg-raised overflow-hidden">
                {!voyagerImgFailed ? (
                  <img
                    src={voyagerImg}
                    alt="Voyager 1 spacecraft beyond the heliopause with 3.7m parabolic dish and Golden Record"
                    referrerPolicy="no-referrer"
                    onError={() => setVoyagerImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-muted">
                    Voyager 1 Interstellar Probe
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
              </div>

              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted">
                    02. Interstellar Trajectory Model · 166 AU
                  </div>
                  <h3 className="text-xl font-semibold text-fg">
                    Voyager 1, Voyager 2 &amp; Halley&apos;s Comet
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">
                    Track Voyager 1 beyond the 120 AU heliopause or jump back to 1P/Halley&apos;s
                    1986 perihelion with modelled anti-solar ion and dust tails.
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onEnterObservatory({ targetId: 'voyager1' })}
                    className="min-h-11 px-4 py-2 rounded-lg border border-line bg-raised hover:bg-bg text-sm font-medium text-fg inline-flex items-center gap-2 transition-colors"
                  >
                    <span>Track Voyager 1</span>
                    <ArrowRight className="w-4 h-4 text-signal" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 3: Gemini AI Guide */}
            <article className="rounded-xl border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs font-mono text-signal">
                  03. Gemini AI Navigator
                </div>
                <h3 className="text-xl font-semibold text-fg">
                  Ask AI to Navigate the Scene or Explain Astronomy
                </h3>
                <p className="text-sm leading-relaxed text-muted">
                  Ask in plain language or by voice: &ldquo;Take me to Saturn&rdquo;, &ldquo;What
                  am I looking at?&rdquo;, or &ldquo;What is happening in space right now?&rdquo;
                  with public web sources and application context.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={onOpenAIGuide}
                  className="min-h-11 px-4 py-2 rounded-lg bg-signal text-signal-ink font-semibold text-sm inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <Compass className="w-4 h-4" />
                  <span>Open AetherAI Guide</span>
                </button>
              </div>
            </article>

            {/* Card 4: JWST 4D Viewfinder */}
            <article className="lg:col-span-2 rounded-xl border border-line bg-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-[58ch]">
                <div className="text-xs font-mono text-flare">
                  04. 4D Optical Viewfinder · Spectral Projection
                </div>
                <h3 className="text-xl font-semibold text-fg">
                  JWST-Inspired Spectral Visualisations &amp; Science Tools
                </h3>
                <p className="text-sm leading-relaxed text-muted">
                  Switch between 3D orbital views and high-magnification 4D infrared optics for
                  exoplanets, Orion Nebula (M42), Carina Cliffs, SMACS 0723, and M87*, plus Solar
                  MHD flares, transit fitting, FITS export, and Firestore Mission Logbook snapshots.
                </p>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onEnterObservatory({
                      openViewfinder: true,
                      openViewfinderTarget: 'orion_m42_target',
                    })
                  }
                  className="min-h-11 px-5 py-2.5 rounded-lg border border-flare/60 bg-flare/15 hover:bg-flare/25 text-flare font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Open 4D Viewfinder</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          </div>
        </section>

        {/* 4. QUICK MISSION LAUNCH STRIP */}
        <section id="missions" className="space-y-5">
          <div className="border-b border-line pb-3">
            <p className="text-xs font-mono text-muted">Example Target Presets</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">
              Explore Example Targets
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() =>
                onEnterObservatory({ targetId: 'halley', isoDate: '1986-02-09T10:00:00Z' })
              }
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-flare">1986 Perihelion · 0.587 AU</div>
                <div className="mt-1 text-base font-semibold text-fg">1P/Halley&apos;s Comet</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>View twin anti-solar tails</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'voyager1' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-signal">Interstellar · 166+ AU</div>
                <div className="mt-1 text-base font-semibold text-fg">Voyager 1 Spacecraft</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Inspect beyond heliopause</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onEnterObservatory({ targetId: 'apophis', isoDate: '2029-04-13T21:46:00Z' })
              }
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-amber-300">Near-Miss · 31,600 km (0.082 LD)</div>
                <div className="mt-1 text-base font-semibold text-fg">Apophis 2029 &amp; NEOs</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Simulate ultra-close Earth flyby</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onEnterObservatory({
                  openViewfinder: true,
                  openViewfinderTarget: 'k218b_target',
                })
              }
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-signal">124 ly · NIRSpec CH₄/CO₂</div>
                <div className="mt-1 text-base font-semibold text-fg">K2-18 b Hycean World</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Inspect 4D transmission spectrum</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'artemis2' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-flare">Moon · NASA Artemis II &amp; HLS</div>
                <div className="mt-1 text-base font-semibold text-fg">Lunar Missions &amp; CAPSTONE</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Track Orion &amp; Rocket Lab NRHO</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'starship_mars' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-sky-300">SpaceX · Interplanetary Transit</div>
                <div className="mt-1 text-base font-semibold text-fg">Starship Mars &amp; Dragon</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Follow Earth–Mars transfer orbit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'methane_sat' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-emerald-300">New Zealand Space Agency</div>
                <div className="mt-1 text-base font-semibold text-fg">MethaneSAT &amp; Māhia LC-1</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Auckland MOCC climate mission</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'escapade' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-3 min-h-[120px]"
            >
              <div>
                <div className="text-xs font-mono text-amber-300">Joint NASA / Rocket Lab NZ</div>
                <div className="mt-1 text-base font-semibold text-fg">ESCAPADE Mars Orbiters</div>
              </div>
              <span className="text-xs text-muted flex items-center gap-1.5">
                <span>Inspect twin Martian spacecraft</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </section>

        {/* 5. NASA & GLOBAL SPACE PORTALS */}
        <section id="portals" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs font-mono text-signal">Official External Resources</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
                NASA &amp; Official Space Websites
              </h2>
            </div>

            {/* Interactive Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter space websites"
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface border border-line"
            >
              {(
                [
                  { id: 'all', label: 'All Sites' },
                  { id: 'nasa', label: 'NASA Sites' },
                  { id: 'telemetry', label: 'Public Data & Feeds' },
                  { id: 'agencies', label: 'Agencies & Archives' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={siteFilter === tab.id}
                  onClick={() => setSiteFilter(tab.id)}
                  className={`min-h-10 sm:min-h-8 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    siteFilter === tab.id
                      ? 'bg-raised text-fg font-semibold'
                      : 'text-muted hover:text-fg'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleSites.map((site) => (
              <a
                key={site.id}
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group p-5 rounded-xl border border-line bg-surface hover:bg-raised transition-colors flex flex-col justify-between gap-4 min-h-[156px]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted">
                    <span>
                      {site.organization} · {site.domain}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-muted group-hover:text-flare transition-colors shrink-0" />
                  </div>
                  <h3 className="text-base font-semibold text-fg group-hover:text-flare transition-colors">
                    {site.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{site.description}</p>
                </div>

                <span className="text-xs font-medium text-signal inline-flex items-center gap-1">
                  <span>Visit website</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>
            ))}
          </div>
        </section>

        {/* 6. PUBLIC JWST ARCHIVE SEARCH */}
        <section id="jwst-archive" className="space-y-6">
          <div className="border-b border-line pb-4">
            <p className="text-xs font-mono text-signal">STScI · MAST public archive</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
              Search real JWST observations
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
              Resolve an astronomical target name and search nearby JWST archive records.
              Results are limited to observations explicitly marked PUBLIC by MAST; this
              tool does not retrieve proprietary data or calibrated image files.
            </p>
          </div>

          <form onSubmit={handleMastSearch} className="flex flex-col sm:flex-row gap-3 rounded-xl border border-line bg-surface p-4">
            <label className="flex-1 space-y-2">
              <span className="text-xs font-medium text-muted">Target name or catalogue identifier</span>
              <input
                value={mastTarget}
                onChange={(event) => setMastTarget(event.target.value)}
                minLength={1}
                maxLength={100}
                required
                placeholder="Try M31, M42, NGC 1300..."
                className="w-full min-h-11 rounded-lg border border-line bg-bg px-3 text-sm text-fg placeholder:text-muted focus-visible:outline-2 focus-visible:outline-signal"
              />
            </label>
            <button
              type="submit"
              disabled={mastSearchLoading || !mastTarget.trim()}
              className="sm:self-end min-h-11 rounded-lg bg-signal px-5 py-2 text-sm font-semibold text-signal-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mastSearchLoading ? 'Searching MAST…' : 'Search JWST archive'}
            </button>
          </form>

          {mastSearchError && (
            <div role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-fg">
              {mastSearchError}
            </div>
          )}

          {mastProductsError && <p role="alert" className="text-xs text-danger">{mastProductsError}</p>}
          {fitsHeaderError && <p role="alert" className="text-xs text-danger">{fitsHeaderError}</p>}

          {mastSearchResults && (
            <div className="space-y-3" aria-live="polite">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-fg">
                    {mastSearchResults.canonicalName}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {mastSearchResults.count} public record{mastSearchResults.count === 1 ? '' : 's'}
                    </span>
                  </h3>
                  <p className="text-xs text-muted">
                    J2000 coordinates · RA {mastSearchResults.coordinates.raDeg.toFixed(5)}° · Dec {mastSearchResults.coordinates.decDeg.toFixed(5)}°
                    · search radius {mastSearchResults.radiusArcsec.toFixed(0)} arcsec
                  </p>
                </div>
                <a
                  href="https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-signal hover:underline"
                >
                  Open MAST Portal ↗
                </a>
              </div>

              {mastSearchResults.observations.some((observation) => observation.s_ra !== null && observation.s_dec !== null) && (
                <section className="rounded-lg border border-line bg-surface p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-fg">Public JWST observation field</h3>
                      <p className="mt-1 text-[10px] text-muted">MAST sky coordinates · approximate tangent-plane projection · {mastSearchResults.radiusArcsec} arcsec search radius</p>
                    </div>
                    <span className="text-[10px] font-mono text-signal">{mastSearchResults.canonicalName}</span>
                  </div>
                  <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center">
                    <svg viewBox="0 0 100 100" role="img" aria-label="Sky field plot of public JWST observation positions around the resolved target coordinates" className="h-52 w-52 max-w-full rounded-full border border-line bg-bg">
                      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity=".25" strokeDasharray="2 2" />
                      <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeOpacity=".12" />
                      <line x1="5" y1="50" x2="95" y2="50" stroke="currentColor" strokeOpacity=".15" />
                      <line x1="50" y1="5" x2="50" y2="95" stroke="currentColor" strokeOpacity=".15" />
                      {mastSearchResults.observations.map((observation, index) => {
                        if (observation.s_ra === null || observation.s_dec === null) return null;
                        const point = projectMastObservation(
                          observation.s_ra,
                          observation.s_dec,
                          mastSearchResults.coordinates.raDeg,
                          mastSearchResults.coordinates.decDeg,
                          mastSearchResults.radiusArcsec
                        );
                        if (point.x < 4 || point.x > 96 || point.y < 4 || point.y > 96) return null;
                        return (
                          <circle key={String(observation.obsid ?? index)} cx={point.x} cy={point.y} r="2.1" fill="#38bdf8" stroke="#e0f2fe" strokeWidth=".6">
                            <title>{observation.obs_id || 'MAST observation ' + String(observation.obsid ?? index)}</title>
                          </circle>
                        );
                      })}
                      <circle cx="50" cy="50" r="2.5" fill="#fbbf24" stroke="#fff7ed" strokeWidth=".7" />
                    </svg>
                    <div className="space-y-2 text-[11px] text-muted">
                      <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-400" />Resolved target centre</p>
                      <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-sky-400" />Public JWST observation position</p>
                      <p>Centre: RA {mastSearchResults.coordinates.raDeg.toFixed(6)}°, Dec {mastSearchResults.coordinates.decDeg.toFixed(6)}°</p>
                      <p>Positions are archive metadata, not detector pixels or telescope pointing telemetry.</p>
                    </div>
                  </div>
                </section>
              )}

              {mastSearchResults.observations.length === 0 ? (
                <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">
                  No observations explicitly marked PUBLIC were returned within this search radius.
                  Try a different target name or use the MAST Portal for broader search options.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mastSearchResults.observations.map((observation, index) => (
                    <article
                      key={String(observation.obsid ?? observation.obs_id ?? index)}
                      className="rounded-lg border border-line bg-surface p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="text-sm font-semibold text-fg break-all">
                          {observation.target_name || mastSearchResults.canonicalName}
                        </h4>
                        <span className="shrink-0 rounded-full border border-signal/30 bg-signal/10 px-2 py-1 text-[10px] font-mono text-signal">
                          PUBLIC
                        </span>
                      </div>
                      <p className="text-xs font-mono text-muted break-all">
                        {observation.obs_id || `MAST observation ${observation.obsid ?? 'record'}`}
                      </p>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                        <div><dt className="text-muted">Instrument</dt><dd className="mt-0.5 text-fg">{observation.instrument_name || 'Not supplied'}</dd></div>
                        <div><dt className="text-muted">Filter</dt><dd className="mt-0.5 text-fg">{observation.filters || 'Not supplied'}</dd></div>
                        <div><dt className="text-muted">Data product</dt><dd className="mt-0.5 text-fg">{observation.dataproduct_type || 'Not supplied'}</dd></div>
                        <div><dt className="text-muted">Calibration level</dt><dd className="mt-0.5 text-fg">{observation.calib_level ?? 'Not supplied'}</dd></div>
                        <div><dt className="text-muted">Proposal</dt><dd className="mt-0.5 text-fg">{observation.proposal_id ?? 'Not supplied'}</dd></div>
                        <div><dt className="text-muted">Principal investigator</dt><dd className="mt-0.5 text-fg">{observation.proposal_pi || 'Not supplied'}</dd></div>
                      </dl>
                      <button
                        type="button"
                        onClick={() => loadMastProducts(observation.obsid)}
                        disabled={observation.obsid === null || mastProductsLoading === String(observation.obsid)}
                        className="min-h-10 rounded-md border border-line px-3 py-2 text-xs font-semibold text-signal hover:bg-raised disabled:opacity-50"
                      >
                        {mastProductsLoading === String(observation.obsid) ? 'Loading products…' : 'View public data products'}
                      </button>
                      {mastProducts[String(observation.obsid)] && (
                        <div className="space-y-2 border-t border-line pt-3">
                          <p className="text-xs font-semibold text-fg">{mastProducts[String(observation.obsid)].totalPublic} public product(s){mastProducts[String(observation.obsid)].truncated ? ' · showing first 100' : ''}</p>
                          {mastProducts[String(observation.obsid)].products.length === 0 ? (
                            <p className="text-xs text-muted">MAST returned no product rows explicitly marked PUBLIC for this observation.</p>
                          ) : mastProducts[String(observation.obsid)].products.map((product, productIndex) => (
                            <div key={product.dataURI} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <p className="break-all font-mono text-fg">{product.productFilename}</p>
                                <p className="text-muted">
                                  {product.productSubGroupDescription || product.productType || 'MAST data product'}
                                  {product.calib_level !== null ? ' · Calibration level ' + product.calib_level : ''}
                                  {product.size !== null ? ' · ' + (product.size / 1048576).toFixed(2) + ' MB' : ''}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-wrap items-center gap-3">
                                {product.productFilename.toLowerCase().endsWith('.fits') && (
                                  <>
                                    <button type="button" onClick={() => loadFitsHeader(observation.obsid, productIndex)} disabled={fitsHeaderLoading === String(observation.obsid) + ':' + productIndex} className="font-semibold text-signal hover:underline disabled:opacity-50">
                                      {fitsHeaderLoading === String(observation.obsid) + ':' + productIndex ? 'Reading header…' : 'Preview FITS header'}
                                    </button>
                                    <button type="button" onClick={() => loadFitsImagePreview(observation.obsid, productIndex)} disabled={fitsImageLoading === String(observation.obsid) + ':' + productIndex} className="font-semibold text-signal hover:underline disabled:opacity-50">
                                      {fitsImageLoading === String(observation.obsid) + ':' + productIndex ? 'Rendering pixels…' : 'Preview image pixels'}
                                    </button>
                                  </>
                                )}
                                <a href={'https://mast.stsci.edu/api/v0.1/Download/file?uri=' + encodeURIComponent(product.dataURI)} target="_blank" rel="noopener noreferrer" className="font-semibold text-signal hover:underline">Download ↗</a>
                              </div>
                              {fitsImagePreviews[String(observation.obsid) + ':' + productIndex] && (
                                <div className="mt-2 w-full rounded-md border border-line bg-bg/60 p-3">
                                  <p className="text-[11px] font-semibold text-fg">Real MAST FITS image pixels · {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].productFilename}</p>
                                  <FitsPixelPreview
                                    preview={fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image}
                                    alt={fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.extensionName || 'FITS image extension'}
                                  />
                                  <p className="mt-2 text-[10px] text-muted">
                                    {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.width.toLocaleString()} × {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.height.toLocaleString()} source pixels · {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.bitpix} BITPIX · {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.bunit || 'units unspecified'} · {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.bytesRead.toLocaleString()} bytes read
                                  </p>
                                  {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.centerSkyCoordinate && (
                                    <p className="mt-1 text-[10px] text-muted">
                                      Approximate image-centre TAN WCS: RA {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.centerSkyCoordinate!.raDeg.toFixed(6)}°, Dec {fitsImagePreviews[String(observation.obsid) + ':' + productIndex].image.centerSkyCoordinate!.decDeg.toFixed(6)}°
                                    </p>
                                  )}
                                  <p className="mt-1 text-[10px] text-muted">{fitsImagePreviews[String(observation.obsid) + ':' + productIndex].displayNotice}</p>
                                </div>
                              )}
                              {fitsImageError && <p role="alert" className="mt-2 text-[11px] text-amber-500">{fitsImageError}</p>}
                              {fitsHeaderPreviews[String(observation.obsid) + ':' + productIndex] && (
                                <div className="mt-2 w-full rounded-md border border-line bg-bg/60 p-3">
                                  <p className="mb-2 text-[11px] font-semibold text-fg">FITS header metadata · {fitsHeaderPreviews[String(observation.obsid) + ':' + productIndex].productFilename}</p>
                                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
                                    {Object.entries(fitsHeaderPreviews[String(observation.obsid) + ':' + productIndex].preview.metadata).map(([key, value]) => (
                                      <div key={key} className="min-w-0">
                                        <dt className="text-[10px] text-muted">{key}</dt>
                                        <dd className="break-words text-[11px] font-mono text-fg">{String(value)}</dd>
                                      </div>
                                    ))}
                                  </dl>
                                  <p className="mt-2 text-[10px] text-muted">Bounded header-only read ({fitsHeaderPreviews[String(observation.obsid) + ':' + productIndex].preview.bytesRead.toLocaleString()} bytes). Header metadata only. Pixel preview is available separately; confirm calibration and WCS before scientific interpretation.</p>
                                </div>
                              )}
                            </div>
                          ))}
                          <p className="text-[10px] text-muted">Only products explicitly labelled PUBLIC are shown. Files are served directly by STScI MAST; AetherOS does not proxy or store them.</p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-muted">
                Source: {mastSearchResults.source}. Queried {new Date(mastSearchResults.queriedAt).toLocaleString()}.
                Metadata only; verify product availability, data rights, and calibration in MAST before scientific use.
              </p>
            </div>
          )}
        </section>

        {/* 7. WORK AND COLLABORATION CONTACT */}
        <section id="work-with-me" className="space-y-6">
          <div className="border-b border-line pb-4">
            <p className="text-xs font-mono text-signal">Professional enquiries</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
              Work with the AetherOS developer
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
              Open to software development contracts, scientific visualisation projects,
              technical collaboration, and opportunities to improve research tools.
              AetherOS is an independent project and is not affiliated with NASA or any space agency.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-signal">
                <BriefcaseBusiness className="w-5 h-5" />
                <h3 className="font-semibold text-fg">Contract and project enquiries</h3>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Please include your organisation, the work or opportunity, expected scope,
                location, and the best way to arrange a conversation.
              </p>
              {PUBLIC_CONTACT_EMAIL ? (
                <a
                  href={`mailto:${PUBLIC_CONTACT_EMAIL}?subject=${encodeURIComponent('AetherOS project or work enquiry')}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-signal px-4 py-2 text-sm font-semibold text-signal-ink hover:opacity-90"
                >
                  <Mail className="w-4 h-4" />
                  Email for work enquiries
                </a>
              ) : (
                <p className="rounded-lg border border-flare/30 bg-flare/10 px-3 py-2 text-xs leading-relaxed text-muted">
                  A public contact email has not been configured yet. Add
                  VITE_PUBLIC_CONTACT_EMAIL after the new inbox is created and verified.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-signal">
                <Github className="w-5 h-5" />
                <h3 className="font-semibold text-fg">Review the project and source</h3>
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Explore the code, development history, and current improvements. Please use
                the project repository for technical feedback rather than posting private
                employment or personal details in public issues.
              </p>
              <a
                href="https://github.com/Chrisjames378/AetherOS-JWST"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-fg hover:bg-raised"
              >
                <Github className="w-4 h-4" />
                Open GitHub project
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* 8. FREQUENTLY ASKED QUESTIONS & CONTROLS GUIDE */}
        <section id="faq" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs font-mono text-signal">Help &amp; Documentation</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
                Frequently Asked Questions
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenAIGuide}
              className="min-h-11 px-4 py-2 rounded-lg border border-signal/50 bg-signal/10 hover:bg-signal/20 text-signal text-xs font-semibold inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
            >
              <Compass className="w-4 h-4" />
              <span>Still curious? Ask AetherAI</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {AETHEROS_FAQ_ITEMS.map((item, idx) => (
              <details
                key={item.id}
                open={idx < 2}
                className="group rounded-xl border border-line bg-surface open:bg-raised/60 transition-colors"
              >
                <summary className="min-h-12 px-4 py-3 cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-fg select-none">
                  <div>
                    <span className="block text-[10px] font-mono uppercase tracking-wider text-signal mb-0.5">
                      {item.category}
                    </span>
                    <span>{item.question}</span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-muted shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="px-4 pb-4 pt-1 text-sm leading-relaxed text-muted border-t border-line/60">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* 9. QUIET FOOTER */}
      <footer className="border-t border-line bg-surface/60 mt-12">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div className="space-y-1">
            <div className="font-semibold text-fg">AetherOS: JWST Observatory</div>
            <div>Compatible with iPhone, Android, iPad, Windows PC, and macOS</div>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <a
              href="https://www.nasa.gov/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-fg transition-colors"
            >
              NASA.gov
            </a>
            <a
              href="https://science.nasa.gov/mission/webb/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-fg transition-colors"
            >
              NASA Webb
            </a>
            <button
              type="button"
              onClick={onOpenAIGuide}
              className="hover:text-fg transition-colors"
            >
              AI Space Guide
            </button>
            <button
              type="button"
              onClick={() => onEnterObservatory()}
              className="text-flare font-semibold hover:underline"
            >
              Enter 3D Observatory
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
