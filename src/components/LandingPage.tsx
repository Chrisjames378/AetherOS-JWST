import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Menu,
  X,
  Orbit,
  ChevronDown,
  Radio,
  Image as ImageIcon,
  Sun,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { AETHEROS_FAQ_ITEMS } from './FAQModal';
import { useLiveSpaceTelemetry } from '../hooks/useLiveSpaceTelemetry';
import { useLiveImagery, IngestedSpaceImage } from '../utils/liveImagery';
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
      'Real-time 3D interactive visualization from NASA Jet Propulsion Laboratory tracking planets, comets, and active spacecraft.',
  },
  {
    id: 'nasa-dsn',
    name: 'Deep Space Network Now',
    organization: 'NASA JPL',
    category: 'telemetry',
    url: 'https://eyes.nasa.gov/apps/dsn-now/dsn.html',
    domain: 'eyes.nasa.gov/dsn-now',
    description:
      'Live status of Goldstone, Madrid, and Canberra ground antenna dishes communicating with JWST, Voyager 1, and Mars orbiters.',
  },
  {
    id: 'nasa-voyager',
    name: 'Voyager Interstellar Mission',
    organization: 'NASA JPL',
    category: 'nasa',
    url: 'https://voyager.jpl.nasa.gov/',
    domain: 'voyager.jpl.nasa.gov',
    description:
      'Live mission odometer, heliopause cosmic-ray instrument telemetry, and Golden Record archive for Voyager 1 and Voyager 2.',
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
      'Live launch manifests, Crew Dragon ISS flights, Artemis Starship HLS lunar lander updates, and interplanetary Mars transit updates.',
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
    openViewfinderImageUrl?: string;
  }) => void;
  onOpenAIGuide: () => void;
  onOpenLiveImagery?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterObservatory,
  onOpenAIGuide,
  onOpenLiveImagery,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [siteFilter, setSiteFilter] = useState<'all' | 'nasa' | 'telemetry' | 'agencies'>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [galaxyImgFailed, setGalaxyImgFailed] = useState(false);
  const [voyagerImgFailed, setVoyagerImgFailed] = useState(false);
  const [failedLiveIds, setFailedLiveIds] = useState<Record<string, boolean>>({});

  const { data: liveTelemetry, status: sseStatus, clockOffsetMs } = useLiveSpaceTelemetry();
  const { bundle: liveImagery, loading: imageryLoading, refresh: refreshImagery } = useLiveImagery('jwst');
  const [liveClockStr, setLiveClockStr] = useState<string>(() =>
    new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
  );

  useEffect(() => {
    const id = setInterval(() => {
      setLiveClockStr(
        new Date(Date.now() + clockOffsetMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
      );
    }, 1000);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  const featuredLivePlates: Array<{ plate: IngestedSpaceImage; viewfinderTarget: string; catalogId: string }> = (() => {
    if (!liveImagery) return [];
    const earth = liveImagery.earthLive || liveImagery.liveFeeds.find((f) => f.id === 'noaa-aurora-north');
    const sdo171 = liveImagery.liveFeeds.find((f) => f.id === 'sdo-aia-171');
    const lasco = liveImagery.liveFeeds.find((f) => f.id === 'soho-lasco-c3');
    const webb = liveImagery.targetImages[0];
    const items: Array<{ plate: IngestedSpaceImage; viewfinderTarget: string; catalogId: string }> = [];
    if (sdo171) items.push({ plate: sdo171, viewfinderTarget: 'carina', catalogId: 'sun' });
    if (earth) items.push({ plate: earth, viewfinderTarget: 'k218b_target', catalogId: 'earth' });
    if (lasco) items.push({ plate: lasco, viewfinderTarget: 'halley_target', catalogId: 'sun' });
    if (webb) items.push({ plate: webb, viewfinderTarget: 'orion_m42_target', catalogId: 'jwst' });
    return items.slice(0, 4);
  })();

  const visibleSites =
    siteFilter === 'all'
      ? SPACE_WEBSITES
      : SPACE_WEBSITES.filter((s) => s.category === siteFilter);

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
              href="#live-telemetry"
              className="hover:text-fg hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Live Feeds
            </a>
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
                <span>JWST L2 Telemetry</span>
                <span aria-hidden="true">·</span>
                <span>Barred Spiral Milky Way</span>
                <span aria-hidden="true">·</span>
                <span>Real-Time Ephemeris</span>
              </div>

              <h1 className="text-[clamp(2.15rem,4vw,3.6rem)] font-bold tracking-tight leading-[1.08] text-fg [text-wrap:balance]">
                Explore the live universe from Earth orbit to deep space.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-muted max-w-[60ch]">
                Navigate a full-scale 3D cosmos spanning the Solar System, Halley&apos;s Comet,
                Voyager 1 at the heliopause, and the Milky Way galaxy. Inspect 4D infrared spectra
                and ask the built-in Gemini AI guide to fly you anywhere or explain what is
                happening in space right now.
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
                    alt="James Webb Space Telescope gold hexagonal mirror array at L2 overlooking cosmic infrared cliffs"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover aspect-video lg:aspect-auto"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 bg-raised text-center space-y-2">
                    <Orbit className="w-10 h-10 text-flare" />
                    <span className="text-sm font-semibold text-fg">James Webb Space Telescope · L2</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg/85 via-bg/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-fg">Sun–Earth L2 Halo Boresight</p>
                    <p className="font-mono text-muted tabular-nums">1.50 million km anti-solar · 0.6–28.0 µm optics</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Full-Width Telemetry KPI Strip */}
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
              <p className="text-xs text-muted">Synchronized Real-Time UTC</p>
              <p className="mt-1 text-base sm:text-lg font-mono font-semibold tabular-nums text-signal">
                {liveClockStr.slice(11)}
                <span className="text-xs font-normal text-muted ml-1.5">SSE {sseStatus.toUpperCase()}</span>
              </p>
            </div>
          </div>
        </section>

        {/* 2.5 REAL-TIME SPACE TELEMETRY & LIVE INGESTED IMAGERY */}
        <section id="live-telemetry" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs font-mono text-signal flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                <span>Real-Time SSE Telemetry &amp; NASA Optical Ingestion</span>
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-fg">
                Live Space Conditions Right Now
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={refreshImagery}
                disabled={imageryLoading}
                className="min-h-10 px-3.5 rounded-lg border border-line bg-surface hover:bg-raised text-xs font-mono text-fg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-signal ${imageryLoading ? 'animate-spin' : ''}`} />
                <span>{imageryLoading ? 'Ingesting Feeds...' : 'Refresh Live Feeds'}</span>
              </button>
              {onOpenLiveImagery && (
                <button
                  type="button"
                  onClick={onOpenLiveImagery}
                  className="min-h-10 px-4 rounded-lg border border-signal/50 bg-signal/15 hover:bg-signal/25 text-xs font-mono font-semibold text-signal inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Open Imagery Observatory</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Space Telemetry Readouts (NOAA SWPC + ISS + NASA DSN) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'iss' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors space-y-1"
            >
              <div className="flex items-center justify-between text-xs text-muted">
                <span>ISS Live Orbit</span>
                <Globe className="w-3.5 h-3.5 text-signal" />
              </div>
              <div className="font-mono text-base sm:text-lg font-semibold text-fg">
                {liveTelemetry?.iss.latitude !== null && liveTelemetry?.iss.latitude !== undefined
                  ? `${liveTelemetry.iss.latitude.toFixed(1)}°, ${liveTelemetry.iss.longitude?.toFixed(1)}°`
                  : 'Syncing...'}
              </div>
              <div className="font-mono text-xs text-signal">
                {liveTelemetry?.iss.altitudeKm
                  ? `${liveTelemetry.iss.altitudeKm} km · ${liveTelemetry.iss.velocityKmH?.toLocaleString()} km/h`
                  : '25544 Groundtrack'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'sun' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors space-y-1"
            >
              <div className="flex items-center justify-between text-xs text-muted">
                <span>NOAA Solar Wind</span>
                <Sun className="w-3.5 h-3.5 text-flare" />
              </div>
              <div className="font-mono text-base sm:text-lg font-semibold text-flare">
                {liveTelemetry?.spaceWeather.solarWindSpeedKmS
                  ? `${liveTelemetry.spaceWeather.solarWindSpeedKmS} km/s`
                  : 'Syncing...'}
              </div>
              <div className="font-mono text-xs text-muted">
                {liveTelemetry?.spaceWeather.imfBzNt !== null && liveTelemetry?.spaceWeather.imfBzNt !== undefined
                  ? `IMF Bz ${liveTelemetry.spaceWeather.imfBzNt} nT · ${liveTelemetry.spaceWeather.solarWindDensityPcm3 ?? '—'} p/cm³`
                  : 'DSCOVR L1 Plasma'}
              </div>
            </button>

            <div className="p-4 rounded-xl border border-line bg-surface space-y-1">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>GOES X-Ray &amp; Kp</span>
                <span className="font-mono text-signal">{liveTelemetry?.spaceWeather.geomagneticScale || 'Nominal'}</span>
              </div>
              <div className="font-mono text-base sm:text-lg font-semibold text-fg">
                {liveTelemetry?.spaceWeather.xrayClass || '—'} · Kp{' '}
                {liveTelemetry?.spaceWeather.kpIndex !== null && liveTelemetry?.spaceWeather.kpIndex !== undefined
                  ? liveTelemetry.spaceWeather.kpIndex
                  : '—'}
              </div>
              <div className="font-mono text-xs text-muted">
                NOAA SWPC Geomagnetic Monitor
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEnterObservatory({ targetId: 'jwst' })}
              className="text-left p-4 rounded-xl border border-line bg-surface hover:bg-raised transition-colors space-y-1"
            >
              <div className="flex items-center justify-between text-xs text-muted">
                <span>NASA DSN Carriers</span>
                <Radio className="w-3.5 h-3.5 text-signal" />
              </div>
              <div className="font-mono text-base sm:text-lg font-semibold text-fg">
                {liveTelemetry?.dsn.activeCarriers !== null && liveTelemetry?.dsn.activeCarriers !== undefined
                  ? `${liveTelemetry.dsn.activeCarriers} Active Links`
                  : 'Syncing...'}
              </div>
              <div className="font-mono text-xs text-signal truncate">
                {liveTelemetry?.dsn.jwstStation
                  ? `JWST Lock: ${liveTelemetry.dsn.jwstStation}`
                  : 'Goldstone · Madrid · Canberra'}
              </div>
            </button>
          </div>

          {/* 4 Live Ingested NASA / SDO / DSCOVR EPIC Imagery Cards */}
          {featuredLivePlates.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredLivePlates.map(({ plate, viewfinderTarget }) => {
                const failed = failedLiveIds[plate.id];
                return (
                  <article
                    key={plate.id}
                    className="rounded-xl border border-line bg-surface overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44 w-full bg-black overflow-hidden border-b border-line/60 flex items-center justify-center">
                        {!failed ? (
                          <img
                            src={plate.imageUrl}
                            alt={plate.title}
                            referrerPolicy="no-referrer"
                            onError={() => setFailedLiveIds((p) => ({ ...p, [plate.id]: true }))}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center p-4 text-center text-muted">
                            <ImageIcon className="w-6 h-6 mb-1" />
                            <span className="font-mono text-[10px]">Feed re-syncing</span>
                          </div>
                        )}
                      </div>
                      <div className="p-4 space-y-1.5">
                        <div className="font-mono text-[11px] text-signal truncate">
                          {plate.instrument}
                        </div>
                        <h3 className="text-sm font-semibold text-fg line-clamp-1">{plate.title}</h3>
                        <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                          {plate.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onEnterObservatory({
                            openViewfinder: true,
                            openViewfinderTarget: viewfinderTarget,
                            openViewfinderImageUrl: plate.imageUrl,
                          })
                        }
                        className="min-h-9 flex-1 px-3 py-1.5 rounded-lg border border-flare/50 bg-flare/15 hover:bg-flare/25 text-flare font-mono text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>Inspect in 4D</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={plate.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-9 px-2.5 rounded-lg border border-line bg-bg hover:bg-raised text-muted hover:text-fg flex items-center justify-center"
                        title="Open upstream NASA source"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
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
                    and real-time Keplerian trajectories from 1986 to 2065.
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
                    02. Interstellar Telemetry · 166 AU
                  </div>
                  <h3 className="text-xl font-semibold text-fg">
                    Voyager 1, Voyager 2 &amp; Halley&apos;s Comet
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">
                    Track Voyager 1 beyond the 120 AU heliopause or jump back to 1P/Halley&apos;s
                    1986 perihelion with live anti-solar ion and dust tails.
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

            {/* Card 3: Real-Time AI Guide */}
            <article className="rounded-xl border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs font-mono text-signal">
                  03. Real-Time Gemini Navigator
                </div>
                <h3 className="text-xl font-semibold text-fg">
                  Ask AI to Fly Anywhere or Explain Live Space
                </h3>
                <p className="text-sm leading-relaxed text-muted">
                  Ask in plain language or by voice: &ldquo;Take me to Saturn&rdquo;, &ldquo;What
                  am I looking at?&rdquo;, or &ldquo;What is happening in space right now?&rdquo;
                  with live telemetry and web-grounded sources.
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
                  Real-Time JWST Spectral Feed &amp; Science Tools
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
            <p className="text-xs font-mono text-muted">Direct Telemetry Presets</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">
              Jump Straight Into Live Targets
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
              <p className="text-xs font-mono text-signal">Verified External Resources</p>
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
                  { id: 'telemetry', label: 'Live Telemetry' },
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

        {/* 6. FREQUENTLY ASKED QUESTIONS & CONTROLS GUIDE */}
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

      {/* 6. QUIET FOOTER */}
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
