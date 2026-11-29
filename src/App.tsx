/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Radio,
  Cpu,
  Bot,
  Volume2,
  VolumeX,
  Camera,
  Sparkles,
  BookOpen,
  Zap,
  ChevronDown,
  Eye,
  EyeOff,
  Users,
  Orbit,
  Activity,
  FileSpreadsheet,
  Building2,
  Compass,
  Home,
  HelpCircle,
  Menu,
  Calendar,
  NotebookPen,
  Sparkles as SparklesIcon,
  Image as ImageIcon,
} from 'lucide-react';
import { CosmicCanvas } from './components/CosmicCanvas';
import { FooterControls } from './components/FooterControls';
import { ObjectDrawer } from './components/ObjectDrawer';
import { DSNPanel } from './components/DSNPanel';
import { UpcomingEventsPanel } from './components/UpcomingEventsPanel';
import { OrbitBenchPanel } from './components/OrbitBenchPanel';
import { AnalystPanel } from './components/AnalystPanel';
import {
  JWSTLiveViewfinder,
  OBSERVATION_SCHEDULE,
  ScienceObservationTarget,
  resolveObservationTarget,
} from './components/JWSTLiveViewfinder';
import { Live4DTargetFeed } from './components/Live4DTargetFeed';
import { JWSTMissionControl } from './components/JWSTMissionControl';
import { AetherosPortalModal } from './components/AetherosPortalModal';
import { CommercialSuiteModal } from './components/CommercialSuiteModal';
import { WSStatusBadge } from './components/WSStatusBadge';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { MissionLogbookModal } from './components/MissionLogbookModal';
import { ResearchLogModal } from './components/ResearchLogModal';
import { PhysicsSandboxModal } from './components/PhysicsSandboxModal';
import { MultiplayerCollab } from './components/MultiplayerCollab';
import { GimbalHUD } from './components/GimbalHUD';
import { LandingPage } from './components/LandingPage';
import { FAQModal } from './components/FAQModal';
import { LiveImageryModal } from './components/LiveImageryModal';
import { haptics } from './utils/haptics';
import {
  AetherAINavigator,
  AIActionCommand,
  AetherAppContext,
} from './components/AetherAINavigator';
import { AuthBar } from './components/AuthBar';
import { ModalWrapper } from './components/tools/ModalWrapper';
import { FlareTool } from './components/tools/FlareTool';
import { TransitTool } from './components/tools/TransitTool';
import { SpectraTool } from './components/tools/SpectraTool';
import { LensTool } from './components/tools/LensTool';
import { FITSTool } from './components/tools/FITSTool';
import { soundscape } from './utils/soundSynthesizer';
import { computeCelestialPosition } from './utils/orbitalMath';
import { getFullTravelMetrics } from './utils/distanceCalculator';
import {
  CelestialCategory,
  CATEGORY_LIST,
  CELESTIAL_MAP,
  CELESTIAL_OBJECTS,
} from './data/celestialCatalog';

export default function App() {
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(Date.now());
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [timeSpeed, setTimeSpeed] = useState<number>(1);
  const [showOrbits, setShowOrbits] = useState<boolean>(true);
  const [showConstellationOverlays, setShowConstellationOverlays] = useState<boolean>(true);
  const [frameMs, setFrameMs] = useState<number | null>(null);

  // Active modal views
  const [activeModal, setActiveModal] = useState<
    | 'dsn'
    | 'upcoming_events'
    | 'live_imagery'
    | 'bench'
    | 'analyst'
    | 'viewfinder'
    | 'jwst_control'
    | 'flare'
    | 'transit'
    | 'spectra'
    | 'lens'
    | 'fits'
    | 'aetheros_portal'
    | 'commercial'
    | 'voice_assistant'
    | 'logbook'
    | 'research_log'
    | 'physics_sandbox'
    | 'collab'
    | 'faq'
    | null
  >(null);

  // Top-level view mode: Landing Portal vs 3D Observatory
  const [viewMode, setViewMode] = useState<'landing' | 'observatory'>('landing');
  const [isAIGuideOpen, setIsAIGuideOpen] = useState<boolean>(false);

  // Clean HUD / Zen mode & grouped header dropdown state
  const [hudVisible, setHudVisible] = useState<boolean>(true);
  const [openMenu, setOpenMenu] = useState<'science' | 'ops' | 'mobile' | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Audio drone state
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);

  // Selected object in inspector drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Camera following target
  const [followingId, setFollowingId] = useState<string | null>(null);
  // Explicit 3D camera flight trigger
  const [targetFlyId, setTargetFlyId] = useState<string | null>(null);
  const [targetFlyNonce, setTargetFlyNonce] = useState<number>(0);
  // Live 4D Imagery Target Feed & initial viewfinder target
  const [live4DFeed, setLive4DFeed] = useState<{
    target: ScienceObservationTarget;
    wavelengthUm?: number;
  } | null>(null);
  const [viewfinderTargetId, setViewfinderTargetId] = useState<string | undefined>(undefined);
  const [viewfinderImageUrl, setViewfinderImageUrl] = useState<string | null>(null);

  // Active category toggles in 3D scene
  const [activeCategories, setActiveCategories] = useState<Record<CelestialCategory, boolean>>({
    planet: true,
    moon: true,
    voyager: true,
    nearmiss: true,
    asteroid: true,
    comet: true,
    probe: true,
    satellite: true,
    galaxy: true,
    bh: true,
    smbh: true,
    sn: true,
    exoplanet: true,
    constellation: true,
    darkmatter: false,
  });

  const speedOptions = [1, 60, 3600, 86400, 2592000, 31557600];
  const dateMin = Date.parse('1986-01-01T00:00:00Z');
  const dateMax = Date.parse('2065-12-31T00:00:00Z');

  // Real-time time progression loop (1x snaps accurately to UTC wall-clock; throttled HUD commits prevent 60Hz tree thrashing)
  const timeRef = useRef<number>(currentTimeMs);
  timeRef.current = currentTimeMs;
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;
  const speedRef = useRef<number>(timeSpeed);
  speedRef.current = timeSpeed;

  useEffect(() => {
    let animId = 0;
    let lastTick = performance.now();
    let lastUiCommit = lastTick;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTick) / 1000, 0.1);
      lastTick = now;

      if (!isPausedRef.current && speedRef.current > 0) {
        if (speedRef.current === 1) {
          timeRef.current = Date.now();
        } else {
          timeRef.current += dt * 1000 * speedRef.current;
        }
        const commitIntervalMs = speedRef.current === 1 ? 120 : 50;
        if (now - lastUiCommit >= commitIntervalMs) {
          lastUiCommit = now;
          setCurrentTimeMs(timeRef.current);
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Keyboard shortcuts: 'H' toggles Zen HUD mode; '/' opens AI Guide; Escape closes dropdowns
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || active?.isContentEditable) {
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setIsAIGuideOpen((prev) => !prev);
        return;
      }
      if ((e.key === 'h' || e.key === 'H') && viewMode === 'observatory') {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        setHudVisible((prev) => !prev);
      }
    };

    const handleOutsideClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [viewMode]);

  const handleTogglePlay = () => {
    setIsPaused((prev) => !prev);
  };

  const handleResetNow = () => {
    const now = Date.now();
    timeRef.current = now;
    setCurrentTimeMs(now);
    setIsPaused(false);
    setTimeSpeed(1);
  };

  const handleCycleSpeed = () => {
    setTimeSpeed((current) => {
      const nextIdx = (speedOptions.indexOf(current) + 1) % speedOptions.length;
      return speedOptions[nextIdx];
    });
  };

  const handleDateChange = (newMs: number) => {
    timeRef.current = newMs;
    setCurrentTimeMs(newMs);
    setIsPaused(true);
  };

  const handleJumpDate = (targetMs: number, targetSkyId?: string) => {
    haptics.selectTarget();
    timeRef.current = targetMs;
    setCurrentTimeMs(targetMs);
    setIsPaused(true);
    if (targetSkyId) {
      setSelectedId(targetSkyId);
      setFollowingId(targetSkyId);
      setTargetFlyId(targetSkyId);
      setTargetFlyNonce((n) => n + 1);
    }
  };

  const handleSelectObject = (id: string) => {
    haptics.selectTarget();
    setSelectedId(id);
    setFollowingId(id);
    setTargetFlyId(id);
    setTargetFlyNonce((n) => n + 1);
  };

  const handleLaunch4DFeed = (target: ScienceObservationTarget, wavelengthUm?: number) => {
    if (target.catalogId) {
      handleSelectObject(target.catalogId);
    }
    setLive4DFeed({ target, wavelengthUm });
  };

  const handleToggleCategory = (cat: CelestialCategory) => {
    haptics.tap();
    setActiveCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const handleToggleSound = () => {
    const active = soundscape.toggle();
    setIsAudioActive(active);
  };

  const selectedSpec = selectedId ? CELESTIAL_MAP.get(selectedId) ?? null : null;

  const gimbalAttitude = useMemo(() => {
    const jwstPos = { x: 0, y: 0, z: 0 };
    computeCelestialPosition('jwst', currentTimeMs, jwstPos);
    const targetSpec = selectedSpec && selectedSpec.id !== 'jwst' ? selectedSpec : null;
    const targetPos = { x: 0, y: 0, z: 0 };
    const hasTarget = targetSpec ? computeCelestialPosition(targetSpec.id, currentTimeMs, targetPos) : false;

    const dx = hasTarget ? targetPos.x - jwstPos.x : jwstPos.x;
    const dy = hasTarget ? targetPos.y - jwstPos.y : jwstPos.y;
    const dz = hasTarget ? targetPos.z - jwstPos.z : jwstPos.z;
    const horiz = Math.hypot(dx, dz) || 1e-6;

    return {
      pitchDeg: Math.atan2(dy, horiz) * (180 / Math.PI),
      yawDeg: ((Math.atan2(dz, dx) * (180 / Math.PI)) + 360) % 360,
      rollDeg: Math.sin(currentTimeMs / 600000) * 6.5,
      targetLabel: targetSpec ? targetSpec.name : 'L2 Anti-Solar',
    };
  }, [currentTimeMs, selectedSpec]);

  const scienceMenuActive =
    activeModal === 'flare' ||
    activeModal === 'transit' ||
    activeModal === 'spectra' ||
    activeModal === 'lens' ||
    activeModal === 'fits' ||
    activeModal === 'physics_sandbox' ||
    activeModal === 'bench';

  const opsMenuActive =
    activeModal === 'dsn' ||
    activeModal === 'upcoming_events' ||
    activeModal === 'live_imagery' ||
    activeModal === 'analyst' ||
    activeModal === 'logbook' ||
    activeModal === 'research_log' ||
    activeModal === 'collab' ||
    activeModal === 'voice_assistant' ||
    activeModal === 'aetheros_portal' ||
    activeModal === 'commercial' ||
    activeModal === 'faq';

  const openModalFromMenu = (modal: typeof activeModal) => {
    haptics.tap();
    if (modal !== 'viewfinder') setViewfinderImageUrl(null);
    setActiveModal((prev) => (prev === modal ? null : modal));
    setOpenMenu(null);
  };

  const handleEnterObservatory = (preset?: {
    targetId?: string;
    isoDate?: string;
    openViewfinder?: boolean;
    openViewfinderTarget?: string;
    openViewfinderImageUrl?: string;
  }) => {
    setViewMode('observatory');
    setHudVisible(true);
    setOpenMenu(null);
    if (preset?.isoDate) {
      const parsed = Date.parse(preset.isoDate);
      if (!Number.isNaN(parsed)) {
        timeRef.current = parsed;
        setCurrentTimeMs(parsed);
        setIsPaused(true);
      }
    }
    if (preset?.targetId) {
      const spec = CELESTIAL_MAP.get(preset.targetId);
      if (spec) {
        setActiveCategories((prev) => ({ ...prev, [spec.category]: true }));
        handleSelectObject(spec.id);
      }
    }
    if (preset?.openViewfinder) {
      setViewfinderTargetId(preset.openViewfinderTarget);
      setViewfinderImageUrl(preset.openViewfinderImageUrl || null);
      setActiveModal('viewfinder');
    } else {
      setViewfinderImageUrl(null);
      setActiveModal(null);
    }
  };

  const aiAppContext: AetherAppContext = useMemo(() => {
    let selectedDetails: AetherAppContext['selectedObject'] = null;
    if (selectedSpec) {
      const travel = getFullTravelMetrics(selectedSpec.id, currentTimeMs);
      selectedDetails = {
        id: selectedSpec.id,
        name: selectedSpec.name,
        category: selectedSpec.category,
        metric: selectedSpec.metric,
        blurb: selectedSpec.blurb,
        distanceKm: travel.kmFormatted,
        distanceMiles: travel.milesFormatted,
        lightTime: travel.lightTimeFormatted,
        referenceFrame: travel.referenceFrame,
      };
    }

    return {
      viewMode,
      currentTimeIso: new Date(currentTimeMs).toISOString(),
      realTimeIso: new Date().toISOString(),
      timeSpeed,
      isPaused,
      showOrbits,
      activeModal,
      selectedObject: selectedDetails,
      visibleLayers: Object.entries(activeCategories)
        .filter(([, visible]) => visible)
        .map(([cat]) => cat),
    };
  }, [viewMode, selectedSpec, currentTimeMs, timeSpeed, isPaused, showOrbits, activeModal, activeCategories]);

  const handleExecuteAIAction = (action: AIActionCommand): string => {
    const args = action.args || {};

    if (action.name === 'fly_to_object') {
      const raw = String(args.objectId || '').trim().toLowerCase();
      const matched =
        CELESTIAL_MAP.get(raw) ||
        CELESTIAL_OBJECTS.find(
          (o) =>
            o.id.toLowerCase() === raw ||
            o.name.toLowerCase() === raw ||
            o.name.toLowerCase().includes(raw)
        );

      if (matched) {
        setViewMode('observatory');
        setHudVisible(true);
        setActiveModal(null);
        setActiveCategories((prev) => ({ ...prev, [matched.category]: true }));
        handleSelectObject(matched.id);
        return `Flew 3D camera to ${matched.name}`;
      }
      return `Target "${raw}" not matched in catalog`;
    }

    if (action.name === 'open_app_section') {
      const section = String(args.section || '').trim();
      if (section === 'landing_page') {
        setActiveModal(null);
        setViewMode('landing');
        return 'Switched to Landing Portal';
      }
      setViewMode('observatory');
      setHudVisible(true);
      if (section === 'observatory_3d') {
        setActiveModal(null);
        return 'Entered 3D Observatory';
      }
      if (section === 'live_4d_feed') {
        const resolved = resolveObservationTarget(selectedId || 'k218b');
        handleLaunch4DFeed(resolved, resolved.defaultWavelengthUm);
        setActiveModal(null);
        return `Opened Live 4D Feed (${resolved.name})`;
      }
      const allowedModals = new Set([
        'dsn',
        'upcoming_events',
        'live_imagery',
        'bench',
        'analyst',
        'viewfinder',
        'jwst_control',
        'flare',
        'transit',
        'spectra',
        'lens',
        'fits',
        'aetheros_portal',
        'commercial',
        'voice_assistant',
        'logbook',
        'research_log',
        'physics_sandbox',
        'collab',
        'faq',
      ]);
      if (allowedModals.has(section)) {
        if (section === 'viewfinder' && selectedId) {
          setViewfinderTargetId(resolveObservationTarget(selectedId).id);
        }
        setViewfinderImageUrl(null);
        setActiveModal(section as typeof activeModal);
        return `Opened ${section.replace(/_/g, ' ')}`;
      }
      return `Opened section ${section}`;
    }

    if (action.name === 'open_4d_viewfinder') {
      const rawTarget = String(args.targetId || '').trim();
      const mode = String(args.mode || 'full');
      const matchedTarget =
        OBSERVATION_SCHEDULE.find((t) => t.id === rawTarget || t.catalogId === rawTarget) ||
        resolveObservationTarget(rawTarget || selectedId || 'orion_nebula');

      setViewMode('observatory');
      setHudVisible(true);
      if (mode === 'docked') {
        setActiveModal(null);
        handleLaunch4DFeed(matchedTarget, matchedTarget.defaultWavelengthUm);
        return `Opened Live 4D Feed for ${matchedTarget.name}`;
      }
      setViewfinderTargetId(matchedTarget.id);
      setActiveModal('viewfinder');
      return `Opened JWST 4D Optics on ${matchedTarget.name}`;
    }

    if (action.name === 'set_simulation_time') {
      const summaryParts: string[] = [];
      if (typeof args.isoDate === 'string' && args.isoDate.trim()) {
        const iso = args.isoDate.trim();
        if (iso.toUpperCase() === 'NOW') {
          const now = Date.now();
          timeRef.current = now;
          setCurrentTimeMs(now);
          setIsPaused(false);
          summaryParts.push('Reset clock to live UTC');
        } else {
          const parsed = Date.parse(iso);
          if (!Number.isNaN(parsed)) {
            const clamped = Math.max(dateMin, Math.min(dateMax, parsed));
            timeRef.current = clamped;
            setCurrentTimeMs(clamped);
            setIsPaused(true);
            summaryParts.push(`Jumped to ${new Date(clamped).toISOString().slice(0, 10)} UTC`);
          }
        }
      }
      if (typeof args.timeSpeed === 'number' && args.timeSpeed > 0) {
        setTimeSpeed(args.timeSpeed);
        setIsPaused(false);
        summaryParts.push(`Speed ${args.timeSpeed}×`);
      }
      if (typeof args.isPaused === 'boolean') {
        setIsPaused(args.isPaused);
        summaryParts.push(args.isPaused ? 'Paused' : 'Playing');
      }
      if (typeof args.showOrbits === 'boolean') {
        setShowOrbits(args.showOrbits);
        summaryParts.push(`Orbits ${args.showOrbits ? 'on' : 'off'}`);
      }
      return summaryParts.join(' · ') || 'Updated simulation clock';
    }

    if (action.name === 'toggle_category_layer') {
      const cat = String(args.category || '').trim() as CelestialCategory;
      const visible = Boolean(args.visible);
      if (cat in activeCategories) {
        setViewMode('observatory');
        setActiveCategories((prev) => ({ ...prev, [cat]: visible }));
        if (cat === 'constellation') {
          setShowConstellationOverlays(visible);
        }
        return `${cat} layer ${visible ? 'shown' : 'hidden'}`;
      }
    }

    if (action.name === 'set_constellation_overlays') {
      const visible = Boolean(args.visible);
      setViewMode('observatory');
      setShowConstellationOverlays(visible);
      if (visible) {
        setActiveCategories((prev) => ({ ...prev, constellation: true }));
      }
      return `4D Constellation Overlays ${visible ? 'enabled' : 'hidden'}`;
    }

    return '';
  };

  return (
    <div className="fixed inset-0 bg-bg text-fg overflow-hidden font-sans select-none">
      {/* 0. LANDING PORTAL VIEW */}
      {viewMode === 'landing' && (
        <LandingPage
          onEnterObservatory={handleEnterObservatory}
          onOpenAIGuide={() => setIsAIGuideOpen(true)}
          onOpenLiveImagery={() => {
            setViewMode('observatory');
            setHudVisible(true);
            setActiveModal('live_imagery');
          }}
        />
      )}

      {/* 1. THREE.JS 3D COSMIC CANVAS (OBSERVATORY VIEW) */}
      {viewMode === 'observatory' && (
      <CosmicCanvas
        currentTimeMs={currentTimeMs}
        showOrbits={showOrbits}
        activeCategories={activeCategories}
        selectedId={selectedId}
        followingId={followingId}
        onPickObject={(id) => {
          setSelectedId(id);
          setFollowingId(id);
        }}
        onSampleFrameMs={(ms) => setFrameMs(ms)}
        targetFlyId={targetFlyId}
        targetFlyNonce={targetFlyNonce}
        hudVisible={hudVisible}
        showConstellationOverlays={showConstellationOverlays}
        onToggleConstellationOverlays={() => setShowConstellationOverlays((p) => !p)}
      />
      )}

      {/* ZEN HUD RESTORE BUTTON */}
      {viewMode === 'observatory' && !hudVisible && (
        <button
          type="button"
          onClick={() => setHudVisible(true)}
          className="pointer-events-auto absolute top-3 left-3 z-40 min-h-10 px-3 rounded border border-line bg-surface/94 text-fg hover:bg-raised font-mono text-xs flex items-center gap-1.5 shadow-xl"
          title="Restore HUD overlays (Shortcut: H)"
        >
          <Eye className="w-3.5 h-3.5 text-signal" />
          <span>Show HUD (H)</span>
        </button>
      )}

      {/* 2. OVERLAY UI LAYER (OBSERVATORY VIEW) */}
      {viewMode === 'observatory' && hudVisible && (
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
        {/* TOP HEADER: Mobile-first single-row bar on phones, 3-zone bar on tablet/desktop */}
        <header className="relative z-30 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-2 sm:px-4 sm:py-2.5">
          {/* ZONE 1: BRANDING & RETURN TO LANDING */}
          <div className="pointer-events-auto bg-surface/94 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-line flex items-center gap-2 shadow-lg shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveModal(null);
                setViewMode('landing');
              }}
              className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-0 sm:px-2 rounded-md border border-line bg-raised/70 hover:bg-raised text-muted hover:text-fg text-xs font-mono flex items-center justify-center gap-1.5 transition-colors"
              title="Back to Landing Page & NASA Portals"
              aria-label="Back to Landing Portal"
            >
              <Home className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-flare" />
              <span className="hidden sm:inline">Portal</span>
            </button>
            <div className="hidden xs:block sm:block">
              <h1 className="font-mono text-xs tracking-widest text-flare font-bold leading-tight">AETHEROS</h1>
              <p className="text-[11px] text-muted hidden xl:block">Drag or pinch to navigate</p>
            </div>
          </div>

          {/* ZONE 2: PRIMARY MISSION & GROUPED WORKSPACE MENUS */}
          <div ref={menuContainerRef} className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setIsAIGuideOpen((v) => !v);
              }}
              className={`min-h-11 sm:min-h-9 px-3 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg whitespace-nowrap ${
                isAIGuideOpen
                  ? 'bg-signal text-signal-ink font-bold'
                  : 'border border-signal/60 bg-surface/94 text-signal hover:bg-signal/15'
              }`}
              title="Real-time Gemini AI Space Guide & Navigator (Shortcut: /)"
            >
              <Compass className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span>AI Guide</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                if (activeModal === 'viewfinder') {
                  setActiveModal(null);
                } else {
                  setViewfinderTargetId(selectedId ? resolveObservationTarget(selectedId).id : undefined);
                  setActiveModal('viewfinder');
                }
              }}
              className={`min-h-11 sm:min-h-9 px-2.5 sm:px-3 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg whitespace-nowrap ${
                activeModal === 'viewfinder'
                  ? 'bg-flare text-flare-ink font-bold'
                  : 'border border-flare/60 bg-surface/94 text-flare hover:bg-flare/15'
              }`}
            >
              <Camera className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="sm:hidden">4D</span>
              <span className="hidden sm:inline">JWST 4D Optics</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setActiveModal(activeModal === 'jwst_control' ? null : 'jwst_control');
              }}
              className={`hidden md:flex min-h-9 px-3 text-xs font-mono rounded-lg transition-colors items-center gap-1.5 shadow-lg whitespace-nowrap ${
                activeModal === 'jwst_control'
                  ? 'bg-amber-400 text-black font-bold'
                  : 'border border-amber-500/50 bg-surface/94 text-amber-300 hover:bg-amber-500/15'
              }`}
              title="JWST Mission Control, 18-Hex Mirror Phasing & Science Slew"
            >
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>JWST Control</span>
            </button>

            {/* DESKTOP SCIENCE TOOLS DROPDOWN */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'science' ? null : 'science'))}
                className={`min-h-9 px-3 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg whitespace-nowrap ${
                  scienceMenuActive || openMenu === 'science'
                    ? 'bg-raised text-fg border border-signal/60 font-semibold'
                    : 'border border-line bg-surface/94 text-fg hover:bg-raised'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Science Tools</span>
                <ChevronDown className="w-3.5 h-3.5 text-muted" />
              </button>

              {openMenu === 'science' && (
                <div className="absolute right-0 lg:left-0 mt-1.5 w-60 rounded-lg border border-line bg-surface p-1.5 shadow-2xl space-y-0.5 z-50 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('flare')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'flare' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Solar MHD Flare Engine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('transit')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'transit' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>Exoplanet Transit Curve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('spectra')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'spectra' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Multi-band Spectroscopy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('lens')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'lens' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                    <span>Gravitational Lensing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('fits')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'fits' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>FITS Science Exporter</span>
                  </button>
                  <div className="my-1 border-t border-line/60" />
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('physics_sandbox')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'physics_sandbox' ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Physics Sandbox (G &amp; Noise)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('bench')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'bench' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5 text-flare shrink-0" />
                    <span>Kepler Orbit Bench</span>
                  </button>
                </div>
              )}
            </div>

            {/* DESKTOP OBSERVATORY OPS DROPDOWN */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'ops' ? null : 'ops'))}
                className={`min-h-9 px-3 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg whitespace-nowrap ${
                  opsMenuActive || openMenu === 'ops'
                    ? 'bg-raised text-fg border border-signal/60 font-semibold'
                    : 'border border-line bg-surface/94 text-fg hover:bg-raised'
                }`}
              >
                <Radio className="w-3.5 h-3.5 text-signal" />
                <span>Observatory Ops</span>
                <ChevronDown className="w-3.5 h-3.5 text-muted" />
              </button>

              {openMenu === 'ops' && (
                <div className="absolute right-0 mt-1.5 w-60 rounded-lg border border-line bg-surface p-1.5 shadow-2xl space-y-0.5 z-50 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('live_imagery')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'live_imagery' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>Live Space Imagery (SDO/EPIC)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('upcoming_events')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'upcoming_events' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-flare shrink-0" />
                    <span>Upcoming Events (Live)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('dsn')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'dsn' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>DSN Telemetry Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('analyst')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'analyst' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>AI Science Analyst</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('research_log')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'research_log' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <NotebookPen className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>Research Log (MD / PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('logbook')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'logbook' ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Mission Logbook (Firestore)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('collab')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'collab' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Observatory Collab Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('voice_assistant')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'voice_assistant' ? 'bg-cyan-500/20 text-cyan-300 font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Voice AI (gemini-4-hydrogen)</span>
                  </button>
                  <div className="my-1 border-t border-line/60" />
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('aetheros_portal')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'aetheros_portal' ? 'bg-flare/20 text-flare font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-flare shrink-0" />
                    <span>AETHEROS Observatory Hub</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('commercial')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'commercial' ? 'bg-cyan-500/20 text-cyan-300 font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Enterprise &amp; Lab Suite</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('faq')}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center gap-2 transition-colors ${
                      activeModal === 'faq' ? 'bg-signal/20 text-signal font-semibold' : 'text-fg hover:bg-raised'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-signal shrink-0" />
                    <span>FAQ &amp; Controls Guide</span>
                  </button>
                </div>
              )}
            </div>

            {/* MOBILE UNIFIED MENU BUTTON (reaches all Control, Science, Ops, Sound, HUD, FAQ on touch screens) */}
            <div className="relative md:hidden">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'mobile' ? null : 'mobile'))}
                className={`min-h-11 px-3 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg ${
                  openMenu === 'mobile' || scienceMenuActive || opsMenuActive || activeModal === 'jwst_control'
                    ? 'bg-raised text-fg border border-signal/60 font-semibold'
                    : 'border border-line bg-surface/94 text-fg'
                }`}
                aria-label="Open Observatory Tools and Ops menu"
                aria-expanded={openMenu === 'mobile'}
              >
                <Menu className="w-4 h-4 text-flare" />
                <span>Menu</span>
              </button>

              {openMenu === 'mobile' && (
                <div className="absolute right-0 mt-1.5 w-64 max-h-[75dvh] overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-2xl space-y-1 z-50 font-mono text-xs">
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted">
                    Mission &amp; Operations
                  </div>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('jwst_control')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-amber-300 hover:bg-raised"
                  >
                    <Cpu className="w-4 h-4 shrink-0" />
                    <span>JWST Mission Control</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('live_imagery')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-signal hover:bg-raised"
                  >
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span>Live Space Imagery (SDO/NASA)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('upcoming_events')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-flare hover:bg-raised"
                  >
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span>Upcoming Events (Live)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('dsn')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Radio className="w-4 h-4 text-signal shrink-0" />
                    <span>DSN Telemetry Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('research_log')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-signal hover:bg-raised"
                  >
                    <NotebookPen className="w-4 h-4 shrink-0" />
                    <span>Research Log (MD / PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('logbook')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Mission Logbook</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowConstellationOverlays((p) => !p);
                      setOpenMenu(null);
                    }}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-amber-200 hover:bg-raised"
                  >
                    <SparklesIcon className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{showConstellationOverlays ? 'Hide Constellation Art' : 'Show Constellation Art'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('faq')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-signal hover:bg-raised"
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    <span>FAQ &amp; Controls Guide</span>
                  </button>

                  <div className="my-1 border-t border-line/60" />
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted">
                    Science Suite
                  </div>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('flare')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Activity className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Solar MHD Flare Engine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('transit')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Orbit className="w-4 h-4 text-signal shrink-0" />
                    <span>Exoplanet Transit Curve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('spectra')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>Multi-band Spectroscopy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('physics_sandbox')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Physics Sandbox</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('fits')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>FITS Science Exporter</span>
                  </button>

                  <div className="my-1 border-t border-line/60" />
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted">
                    Observatory Controls
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleSound();
                      setOpenMenu(null);
                    }}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    {isAudioActive ? <Volume2 className="w-4 h-4 text-flare" /> : <VolumeX className="w-4 h-4 text-muted" />}
                    <span>{isAudioActive ? 'Mute Cosmic Sound' : 'Enable Cosmic Sound'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setHudVisible(false);
                    }}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-muted hover:text-fg hover:bg-raised"
                  >
                    <EyeOff className="w-4 h-4 shrink-0" />
                    <span>Zen Mode (Hide HUD)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFromMenu('collab')}
                    className="w-full min-h-11 text-left px-3 rounded-lg flex items-center gap-2 text-fg hover:bg-raised"
                  >
                    <Users className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>Collab Room</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ZONE 3: SYSTEM STATUS, SOUND, ZEN HUD, AUTH (Desktop & Tablet) */}
          <div className="pointer-events-auto hidden md:flex items-center gap-1.5">
            <WSStatusBadge onClick={() => setActiveModal('live_imagery')} />

            <button
              type="button"
              onClick={handleToggleSound}
              className={`min-h-9 px-2.5 text-xs font-mono rounded-lg transition-colors flex items-center gap-1.5 shadow-lg ${
                isAudioActive
                  ? 'bg-flare text-flare-ink font-bold'
                  : 'border border-line bg-surface/94 text-fg hover:bg-raised'
              }`}
              title={isAudioActive ? 'Mute cosmic soundscape' : 'Enable cosmic soundscape'}
            >
              {isAudioActive ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden lg:inline">{isAudioActive ? 'Sound on' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setHudVisible(false);
              }}
              className="min-h-9 px-2.5 text-xs font-mono rounded-lg border border-line bg-surface/94 text-muted hover:text-fg hover:bg-raised transition-colors flex items-center gap-1.5 shadow-lg"
              title="Zen mode: hide HUD overlays (Shortcut: H)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">HUD (H)</span>
            </button>

            <AuthBar />
          </div>
        </header>

        {/* MIDDLE SECTION: LEFT CATEGORY PICKER & FLOATING PANELS */}
        <div className="flex min-h-0 flex-1 items-end justify-between gap-3 p-3 sm:items-stretch sm:p-4">
          {/* DESKTOP VERTICAL CATEGORY BAR (Includes Voyager & Near-Miss toggles) */}
          <div className="pointer-events-auto hidden max-h-[60vh] flex-col gap-1 self-end overflow-y-auto sm:flex border border-line bg-surface/94 p-1.5 rounded-lg shadow-xl">
            {CATEGORY_LIST.map((cat) => {
              const isActive = activeCategories[cat.id];
              const isDarkMatter = cat.id === 'darkmatter';
              const isVoyager = cat.id === 'voyager';
              const isNearMiss = cat.id === 'nearmiss';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleToggleCategory(cat.id)}
                  className={`min-h-8 px-3 text-left text-xs font-mono rounded transition-colors flex items-center justify-between gap-2 ${
                    isDarkMatter
                      ? isActive
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 font-bold'
                        : 'text-cyan-400/80 hover:text-cyan-300 hover:bg-cyan-500/10 border border-cyan-500/30'
                      : isVoyager
                      ? isActive
                        ? 'bg-teal-500/20 text-signal border border-signal/50 font-bold'
                        : 'text-signal/70 hover:text-signal hover:bg-teal-500/10 border border-transparent'
                      : isNearMiss
                      ? isActive
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 font-bold'
                        : 'text-amber-300/70 hover:text-amber-300 hover:bg-amber-500/10 border border-transparent'
                      : isActive
                      ? 'bg-raised text-fg font-semibold'
                      : 'text-muted/60 hover:text-muted hover:bg-surface'
                  }`}
                >
                  <span>{cat.label}</span>
                  {(isDarkMatter || isVoyager || isNearMiss) && isActive && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isDarkMatter ? 'bg-cyan-400' : isVoyager ? 'bg-signal' : 'bg-amber-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* DSN PANEL */}
          {activeModal === 'dsn' && (
            <DSNPanel
              currentTimeMs={currentTimeMs}
              onClose={() => setActiveModal(null)}
              onFly={(skyId) => {
                handleSelectObject(skyId);
                setActiveModal(null);
              }}
              onOpenViewfinder={() => setActiveModal('viewfinder')}
            />
          )}

          {/* UPCOMING ASTRONOMICAL EVENTS & SPACE WEATHER PANEL */}
          {activeModal === 'upcoming_events' && (
            <UpcomingEventsPanel
              onClose={() => setActiveModal(null)}
              onJumpToEvent={(isoDate, targetId) => {
                handleEnterObservatory({ targetId, isoDate });
              }}
            />
          )}

          {/* ORBIT BENCH PANEL */}
          {activeModal === 'bench' && (
            <OrbitBenchPanel
              onClose={() => setActiveModal(null)}
              frameMs={frameMs}
            />
          )}

          {/* ANALYST PANEL */}
          {activeModal === 'analyst' && (
            <AnalystPanel
              onClose={() => setActiveModal(null)}
            />
          )}

          {/* CELESTIAL OBJECT INSPECTOR DRAWER */}
          {selectedSpec && !activeModal && (
            <ObjectDrawer
              object={selectedSpec}
              currentTimeMs={currentTimeMs}
              isFollowing={followingId === selectedSpec.id}
              onToggleFollow={() => {
                if (followingId === selectedSpec.id) {
                  setFollowingId(null);
                } else {
                  setFollowingId(selectedSpec.id);
                  setTargetFlyId(selectedSpec.id);
                  setTargetFlyNonce((n) => n + 1);
                }
              }}
              onJumpDate={handleJumpDate}
              onOpenTool={(tool) => setActiveModal(tool)}
              onOpenViewfinder={() => {
                setViewfinderTargetId(resolveObservationTarget(selectedSpec.id).id);
                setViewfinderImageUrl(null);
                setActiveModal('viewfinder');
              }}
              onOpen4DFeed={() => {
                const resolved = resolveObservationTarget(selectedSpec.id);
                handleLaunch4DFeed(resolved, resolved.defaultWavelengthUm);
              }}
              onOpenJWSTControl={() => setActiveModal('jwst_control')}
              onOpenLiveImagery={() => setActiveModal('live_imagery')}
              onBookmarkResearchLog={() => setActiveModal('research_log')}
              onClose={() => {
                setSelectedId(null);
                setFollowingId(null);
              }}
            />
          )}
        </div>

        {/* BOTTOM FOOTER CONTROLS */}
        <FooterControls
          isPaused={isPaused}
          onTogglePlay={handleTogglePlay}
          onResetNow={handleResetNow}
          currentTimeMs={currentTimeMs}
          timeSpeed={timeSpeed}
          onCycleSpeed={handleCycleSpeed}
          showOrbits={showOrbits}
          onToggleOrbits={() => setShowOrbits((prev) => !prev)}
          dateMin={dateMin}
          dateMax={dateMax}
          onDateChange={handleDateChange}
          onJumpDate={handleJumpDate}
          onSelectObject={handleSelectObject}
          activeCategories={activeCategories}
          onToggleCategory={handleToggleCategory}
          onOpenAetherosPortal={() => setActiveModal('aetheros_portal')}
          onOpenLiveImagery={() => setActiveModal('live_imagery')}
          onOpenAIGuide={() => setIsAIGuideOpen((v) => !v)}
          isAIGuideOpen={isAIGuideOpen}
        />
      </div>
      )}

      {/* 3. MODAL RESEARCH TOOL DIALOGS & AETHEROS (OBSERVATORY VIEW) */}
      {viewMode === 'observatory' && activeModal === 'live_imagery' && (
        <LiveImageryModal
          initialTarget={selectedId || 'jwst'}
          onClose={() => setActiveModal(null)}
          onInspectInViewfinder={(targetId, imageUrl) => {
            setViewfinderTargetId(targetId);
            setViewfinderImageUrl(imageUrl);
            setActiveModal('viewfinder');
          }}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'aetheros_portal' && (
        <AetherosPortalModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onOpenBench={() => setActiveModal('bench')}
          onOpenViewfinder={() => {
            setViewfinderImageUrl(null);
            setActiveModal('viewfinder');
          }}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'viewfinder' && (
        <JWSTLiveViewfinder
          initialTargetId={viewfinderTargetId}
          initialImageUrl={viewfinderImageUrl}
          onClose={() => {
            setViewfinderImageUrl(null);
            setActiveModal(null);
          }}
          onLaunch4DFeed={handleLaunch4DFeed}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'jwst_control' && (
        <JWSTMissionControl
          onClose={() => setActiveModal(null)}
          onFlyToJWST={() => {
            handleSelectObject('jwst');
            setActiveModal(null);
          }}
          onSlewToTarget={(targetId) => {
            handleSelectObject(targetId);
          }}
          onOpenViewfinder={() => setActiveModal('viewfinder')}
          onOpenFits={() => setActiveModal('fits')}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'flare' && (
        <ModalWrapper title="Solar MHD Flare Engine" onClose={() => setActiveModal(null)}>
          <FlareTool />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'transit' && (
        <ModalWrapper title="Exoplanet Transit Light Curve" onClose={() => setActiveModal(null)}>
          <TransitTool />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'spectra' && (
        <ModalWrapper title="Multi-band Spectroscopy" onClose={() => setActiveModal(null)}>
          <SpectraTool />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'lens' && (
        <ModalWrapper title="Gravitational Lens & Einstein Ring" onClose={() => setActiveModal(null)}>
          <LensTool />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'fits' && (
        <ModalWrapper title="FITS Science Data Exporter" onClose={() => setActiveModal(null)}>
          <FITSTool />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'commercial' && (
        <CommercialSuiteModal
          isOpen={true}
          onClose={() => setActiveModal(null)}
          onEnableKioskMode={() => {
            setActiveModal(null);
            setShowOrbits(false);
          }}
          onEnableLabMode={() => {
            setActiveModal(null);
            setActiveModal('transit');
          }}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'voice_assistant' && (
        <VoiceAssistantModal
          onClose={() => setActiveModal(null)}
          currentTargetName={selectedSpec ? selectedSpec.name : 'JWST Solar-Earth L2 Orbit'}
          currentTargetId={selectedSpec ? selectedSpec.id : 'jwst'}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'logbook' && (
        <MissionLogbookModal
          onClose={() => setActiveModal(null)}
          currentTargetName={selectedSpec ? selectedSpec.name : 'JWST Solar-Earth L2 Orbit'}
          currentTargetId={selectedSpec ? selectedSpec.id : 'jwst'}
          currentTimeMs={currentTimeMs}
          onFlyToTarget={(targetId) => {
            handleSelectObject(targetId);
          }}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'research_log' && (
        <ResearchLogModal
          onClose={() => setActiveModal(null)}
          currentTargetId={selectedId || 'jwst'}
          currentTimeMs={currentTimeMs}
          gimbalAttitude={gimbalAttitude}
          activeWavelengthUm={live4DFeed?.wavelengthUm}
          onJumpToEntry={(targetId, timeMs) => {
            handleJumpDate(timeMs, targetId);
          }}
        />
      )}

      {viewMode === 'observatory' && activeModal === 'physics_sandbox' && (
        <PhysicsSandboxModal onClose={() => setActiveModal(null)} />
      )}

      {viewMode === 'observatory' && activeModal === 'collab' && (
        <ModalWrapper title="Observatory Collaboration Room" onClose={() => setActiveModal(null)}>
          <MultiplayerCollab />
        </ModalWrapper>
      )}

      {viewMode === 'observatory' && activeModal === 'faq' && (
        <FAQModal
          onClose={() => setActiveModal(null)}
          onOpenAIGuide={() => {
            setActiveModal(null);
            setIsAIGuideOpen(true);
          }}
        />
      )}

      {/* Docked Live 4D Target Imagery Feed */}
      {viewMode === 'observatory' && hudVisible && live4DFeed && !activeModal && (
        <Live4DTargetFeed
          target={live4DFeed.target}
          initialWavelengthUm={live4DFeed.wavelengthUm}
          onSelectTarget={(nextTarget) => {
            if (nextTarget.catalogId) {
              handleSelectObject(nextTarget.catalogId);
            }
            setLive4DFeed({ target: nextTarget, wavelengthUm: nextTarget.defaultWavelengthUm });
          }}
          onExpandViewfinder={(tid) => {
            setViewfinderTargetId(tid);
            setActiveModal('viewfinder');
          }}
          onClose={() => setLive4DFeed(null)}
        />
      )}

      {/* 3D attitude & Ecliptic plane orientation gimbal HUD */}
      {viewMode === 'observatory' && hudVisible && !activeModal && !live4DFeed && !isAIGuideOpen && (
        <GimbalHUD
          currentTimeMs={currentTimeMs}
          pitchDeg={gimbalAttitude.pitchDeg}
          yawDeg={gimbalAttitude.yawDeg}
          rollDeg={gimbalAttitude.rollDeg}
          targetLabel={gimbalAttitude.targetLabel}
        />
      )}

      {/* Real-Time Gemini Space Navigator (accessible from both Landing Page & Observatory) */}
      {isAIGuideOpen && (
        <AetherAINavigator
          appContext={aiAppContext}
          onExecuteAction={handleExecuteAIAction}
          onClose={() => setIsAIGuideOpen(false)}
        />
      )}
    </div>
  );
}
