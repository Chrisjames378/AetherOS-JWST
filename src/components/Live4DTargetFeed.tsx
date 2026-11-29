import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Maximize2,
  Minimize2,
  Compass,
  Grid3X3,
  Pause,
  Play,
  Sliders,
  Gauge,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Crosshair,
  Layers,
} from 'lucide-react';
import { useLiveImagery } from '../utils/liveImagery';
import {
  CameraPositionReadout,
  CameraVantage,
  JWST4DViewport,
  LODLevel,
  ViewportPerfStats,
} from './JWST4DViewport';
import {
  OBSERVATION_SCHEDULE,
  ScienceObservationTarget,
} from './JWSTLiveViewfinder';

interface Live4DTargetFeedProps {
  target: ScienceObservationTarget;
  initialWavelengthUm?: number;
  onSelectTarget: (target: ScienceObservationTarget) => void;
  onExpandViewfinder: (targetId: string) => void;
  onClose: () => void;
}

const LOD_MODES: Array<'AUTO' | LODLevel> = ['AUTO', 'ULTRA', 'HIGH', 'BALANCED', 'ECO'];
const VANTAGE_PRESETS: Array<{ id: CameraVantage; label: string }> = [
  { id: 'DEFAULT', label: '3/4' },
  { id: 'FRONT', label: 'Front' },
  { id: 'SIDE', label: 'Side' },
  { id: 'POLAR', label: 'Polar' },
  { id: 'CLOSE', label: 'Close' },
];

export const Live4DTargetFeed: React.FC<Live4DTargetFeedProps> = ({
  target,
  initialWavelengthUm,
  onSelectTarget,
  onExpandViewfinder,
  onClose,
}) => {
  const [wavelengthUm, setWavelengthUm] = useState<number>(
    initialWavelengthUm ?? target.defaultWavelengthUm
  );
  const [isPlaying4D, setIsPlaying4D] = useState<boolean>(true);
  const [showSpacetimeGrid, setShowSpacetimeGrid] = useState<boolean>(true);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [lodMode, setLodMode] = useState<'AUTO' | LODLevel>('AUTO');

  const [opticalViewMode, setOpticalViewMode] = useState<'ORBITAL' | 'HIGH_MAG'>('HIGH_MAG');
  const [transitionSeq, setTransitionSeq] = useState<number>(0);
  const [cameraVantage, setCameraVantage] = useState<CameraVantage>('DEFAULT');
  const [vantageSeq, setVantageSeq] = useState<number>(0);
  const [panNudge, setPanNudge] = useState<{ dx: number; dy: number; dz: number; seq: number } | undefined>(
    undefined
  );
  const [camPos, setCamPos] = useState<CameraPositionReadout>({ x: 0, y: 0, z: 4.1, dist: 4.1 });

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
  const [fpsHistory, setFpsHistory] = useState<number[]>([60, 60, 60, 60, 60]);

  const { bundle: imageryBundle } = useLiveImagery(target.catalogId || target.id);
  const [plateMode, setPlateMode] = useState<'4d' | 'fused' | 'real'>('4d');
  const [plateIdx, setPlateIdx] = useState<number>(0);

  const plates = [
    ...(imageryBundle?.targetImages || []),
    ...(imageryBundle?.liveFeeds || []),
  ];
  const currentPlate = plates[plateIdx % Math.max(plates.length, 1)] || null;

  useEffect(() => {
    setWavelengthUm(initialWavelengthUm ?? target.defaultWavelengthUm);
    setCameraVantage('DEFAULT');
    setVantageSeq((s) => s + 1);
    setPlateIdx(0);
  }, [target.id, initialWavelengthUm, target.defaultWavelengthUm]);

  const handlePerfUpdate = useCallback((stats: ViewportPerfStats) => {
    setPerfStats(stats);
    setFpsHistory((prev) => {
      const next = [...prev, stats.fps];
      return next.length > 20 ? next.slice(next.length - 20) : next;
    });
  }, []);

  const triggerNudge = useCallback((dx: number, dy: number, dz: number) => {
    setPanNudge((prev) => ({
      dx,
      dy,
      dz,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const selectVantage = useCallback((vantage: CameraVantage) => {
    setCameraVantage(vantage);
    setVantageSeq((s) => s + 1);
  }, []);

  const cycleLodMode = () => {
    setLodMode((curr) => {
      const idx = LOD_MODES.indexOf(curr);
      return LOD_MODES[(idx + 1) % LOD_MODES.length];
    });
  };

  const fpsColorClass =
    perfStats.fps >= 55
      ? 'text-emerald-400'
      : perfStats.fps >= 40
      ? 'text-amber-300'
      : 'text-rose-400';

  const lodBadgeClass =
    perfStats.lodLevel === 'ULTRA' || perfStats.lodLevel === 'HIGH'
      ? 'border-signal/40 bg-signal/15 text-signal'
      : perfStats.lodLevel === 'BALANCED'
      ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
      : 'border-rose-400/50 bg-rose-500/15 text-rose-300';

  const sparkPoints = fpsHistory
    .map((val, i) => {
      const x = fpsHistory.length > 1 ? (i / (fpsHistory.length - 1)) * 52 : 0;
      const clamped = Math.max(10, Math.min(65, val));
      const y = 14 - ((clamped - 10) / 55) * 12;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <aside className="pointer-events-auto absolute bottom-16 left-3 sm:left-[240px] z-30 w-[min(390px,calc(100vw-24px))] rounded-xl border border-signal/40 bg-surface shadow-2xl overflow-hidden font-mono text-fg">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-bg border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-3.5 h-3.5 text-signal shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-wider text-signal uppercase truncate">
              LIVE 4D TARGET FEED · {target.instrument}
            </div>
            <div className="text-[11px] font-bold text-fg truncate">
              {target.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsCollapsed((c) => !c)}
            className="p-1 text-muted hover:text-fg hover:bg-raised rounded transition-colors"
            title={isCollapsed ? 'Expand Live 4D Feed' : 'Minimize Live 4D Feed'}
          >
            {isCollapsed ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onExpandViewfinder(target.id)}
            className="px-1.5 py-0.5 text-[10px] bg-flare/20 hover:bg-flare/30 text-flare border border-flare/40 rounded font-bold transition-colors"
            title="Open Full 4D Viewfinder"
          >
            Full
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-muted hover:text-fg hover:bg-raised rounded transition-colors"
            title="Close Live 4D Feed"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Live 4D WebGL Viewport */}
          <div className="relative h-52 w-full bg-[#020409]">
            <JWST4DViewport
              targetId={target.id}
              wavelengthUm={wavelengthUm}
              timePhase={0}
              isPlaying4D={isPlaying4D}
              timeRate4D={1.0}
              showSpacetimeGrid={showSpacetimeGrid}
              showSpikes={true}
              showMicroshutters={false}
              showGuider={true}
              compact={true}
              lodMode={lodMode}
              opticalViewMode={opticalViewMode}
              transitionSeq={transitionSeq}
              cameraVantage={cameraVantage}
              vantageSeq={vantageSeq}
              panNudge={panNudge}
              realImageUrl={currentPlate?.imageUrl || null}
              realImageBlend={plateMode === '4d' ? 0 : plateMode === 'fused' ? 0.55 : 0.96}
              onPerformanceUpdate={handlePerfUpdate}
              onCameraMove={setCamPos}
            />

            {/* Solid Telemetry Stamps (no backdrop-blur over WebGL) */}
            <div className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-flare font-bold">
              λ = {wavelengthUm.toFixed(2)} µm · 3D+Δt
            </div>
            <div className="pointer-events-none absolute top-2 right-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-signal font-semibold">
              XYZ [{camPos.x.toFixed(1)}, {camPos.y.toFixed(1)}, {camPos.z.toFixed(1)}]
            </div>
            <div className="pointer-events-none absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-muted flex items-center gap-1">
              <Crosshair className="w-2.5 h-2.5 text-signal" />
              <span>Dbl-click feature to aim · Drag/Pan</span>
            </div>
            <div className="pointer-events-none absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-muted">
              {target.distance}
            </div>
          </div>

          {/* 60 FPS Performance Monitoring & Automatic LOD Downsampling Strip */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-raised border-t border-line text-[10px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Gauge className={`w-3.5 h-3.5 shrink-0 ${fpsColorClass}`} />
              <span className={`font-bold ${fpsColorClass}`}>
                {perfStats.fps} FPS
              </span>
              <span className="text-muted text-[9px]">
                {perfStats.frameTimeMs.toFixed(1)}ms · p95 {perfStats.p95FrameTimeMs.toFixed(1)}ms
              </span>
              {perfStats.droppedFrames > 0 && (
                <span className="text-[9px] text-amber-300" title="Frames exceeding 16.7ms 60 FPS budget">
                  · {perfStats.droppedFrames} drop
                </span>
              )}
              <svg
                width="52"
                height="16"
                viewBox="0 0 52 16"
                className="shrink-0 hidden sm:block ml-0.5"
                aria-label="FPS trend"
              >
                <line x1="0" y1="3" x2="52" y2="3" stroke="#2a3548" strokeWidth="0.8" strokeDasharray="2 2" />
                <polyline
                  fill="none"
                  stroke={perfStats.fps >= 55 ? '#34d399' : perfStats.fps >= 40 ? '#fcd34d' : '#fb7185'}
                  strokeWidth="1.4"
                  points={sparkPoints}
                />
              </svg>
            </div>

            <button
              type="button"
              onClick={cycleLodMode}
              className={`px-1.5 py-0.5 rounded border text-[9px] font-bold transition-colors shrink-0 ${lodBadgeClass}`}
              title={`LOD Mode: ${lodMode} (Target 60 FPS · DPR ${perfStats.pixelRatio}× · ${Math.round(perfStats.particleRatio * 100)}% particles). Click to cycle AUTO / ULTRA / HIGH / BALANCED / ECO.`}
            >
              {lodMode === 'AUTO'
                ? `AUTO ${perfStats.autoDownsampled ? '↓ ' : ''}${perfStats.lodLevel}`
                : `LOD: ${perfStats.lodLevel}`}
            </button>
          </div>

          {/* Real-Time Position & Vantage Camera Controls */}
          <div className="px-2.5 py-1.5 bg-surface border-t border-line space-y-1.5 text-[9.5px]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-muted uppercase tracking-wider font-bold shrink-0">Vantage:</span>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                {VANTAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectVantage(preset.id)}
                    className={`px-1.5 py-0.5 rounded border transition-colors ${
                      cameraVantage === preset.id
                        ? 'border-signal bg-signal/15 text-signal font-bold'
                        : 'border-line bg-bg text-muted hover:text-fg'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setOpticalViewMode((m) => (m === 'HIGH_MAG' ? 'ORBITAL' : 'HIGH_MAG'));
                    setTransitionSeq((n) => n + 1);
                  }}
                  className={`px-1.5 py-0.5 rounded border transition-colors font-bold ${
                    opticalViewMode === 'HIGH_MAG'
                      ? 'border-flare/50 bg-flare/15 text-flare'
                      : 'border-signal/50 bg-signal/15 text-signal'
                  }`}
                  title="Switch 3D-to-Target Orbital / High-Mag Lock"
                >
                  {opticalViewMode === 'HIGH_MAG' ? 'Lock' : 'Orbital'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-muted uppercase tracking-wider font-bold shrink-0">
                Move Cam:
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => triggerNudge(-0.45, 0, 0)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
                  title="Pan Left"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerNudge(0, 0.4, 0)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
                  title="Pan Up"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerNudge(0, -0.4, 0)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
                  title="Pan Down"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerNudge(0.45, 0, 0)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-fg"
                  title="Pan Right"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerNudge(0, 0, 0.65)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-signal"
                  title="Move Closer (Dolly In)"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerNudge(0, 0, -0.65)}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-muted hover:text-fg"
                  title="Move Back (Dolly Out)"
                >
                  <ZoomOut className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => selectVantage('DEFAULT')}
                  className="p-1 rounded bg-bg hover:bg-raised border border-line text-flare"
                  title="Recenter Target"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick 4D Controls & Target Sync Selector */}
          <div className="p-2.5 bg-bg space-y-2 border-t border-line text-[10px]">
            <div className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-signal shrink-0" />
              <select
                value={target.id}
                onChange={(e) => {
                  const found = OBSERVATION_SCHEDULE.find((t) => t.id === e.target.value);
                  if (found) onSelectTarget(found);
                }}
                className="flex-1 min-w-0 bg-raised border border-line text-fg px-2 py-1 rounded text-[10px] font-bold focus:outline-none focus:border-signal"
              >
                {OBSERVATION_SCHEDULE.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying4D((p) => !p)}
                className="px-2 py-1 rounded bg-signal/15 hover:bg-signal/25 border border-signal/35 text-signal font-bold flex items-center gap-1 shrink-0"
              >
                {isPlaying4D ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isPlaying4D ? '4D Live' : 'Paused'}
              </button>

              <button
                type="button"
                onClick={() => setShowSpacetimeGrid((g) => !g)}
                className={`px-2 py-1 rounded border flex items-center gap-1 shrink-0 ${
                  showSpacetimeGrid
                    ? 'border-signal/40 bg-signal/15 text-signal font-bold'
                    : 'border-line bg-surface text-muted'
                }`}
                title="Toggle 4D Spacetime Curvature Grid"
              >
                <Grid3X3 className="w-3 h-3" />
                Metric
              </button>

              <button
                type="button"
                onClick={() =>
                  setPlateMode((m) => (m === '4d' ? 'fused' : m === 'fused' ? 'real' : '4d'))
                }
                className={`px-2 py-1 rounded border flex items-center gap-1 shrink-0 ${
                  plateMode !== '4d'
                    ? 'border-flare/50 bg-flare/15 text-flare font-bold'
                    : 'border-line bg-surface text-muted'
                }`}
                title="Cycle 4D Sim / Fused NASA Plate / Real NASA Plate"
              >
                <Layers className="w-3 h-3" />
                {plateMode === '4d' ? '4D' : plateMode === 'fused' ? 'Fused' : 'NASA'}
              </button>

              {plates.length > 1 && plateMode !== '4d' && (
                <button
                  type="button"
                  onClick={() => setPlateIdx((i) => (i + 1) % plates.length)}
                  className="px-1.5 py-1 rounded border border-line bg-surface hover:bg-raised text-signal font-bold shrink-0"
                  title={currentPlate ? `Plate: ${currentPlate.title}` : 'Next NASA Plate'}
                >
                  #{(plateIdx % plates.length) + 1}
                </button>
              )}

              <div className="flex-1 flex items-center gap-1.5 min-w-0">
                <Sliders className="w-3 h-3 text-flare shrink-0" />
                <input
                  type="range"
                  min={0.6}
                  max={28.0}
                  step={0.1}
                  value={wavelengthUm}
                  onChange={(e) => setWavelengthUm(parseFloat(e.target.value))}
                  className="w-full accent-flare cursor-pointer"
                  title="Hyperspectral Wavelength λ (µm)"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
