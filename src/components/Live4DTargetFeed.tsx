import React, { useState, useEffect } from 'react';
import {
  X,
  Maximize2,
  Minimize2,
  Compass,
  Grid3X3,
  Pause,
  Play,
  Sliders,
} from 'lucide-react';
import { JWST4DViewport } from './JWST4DViewport';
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

  useEffect(() => {
    setWavelengthUm(initialWavelengthUm ?? target.defaultWavelengthUm);
  }, [target.id, initialWavelengthUm, target.defaultWavelengthUm]);

  return (
    <aside className="pointer-events-auto absolute bottom-16 left-3 sm:left-[240px] z-30 w-[min(360px,calc(100vw-24px))] rounded-xl border border-signal/40 bg-surface shadow-2xl overflow-hidden font-mono text-fg">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-bg border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full bg-signal shrink-0" />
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
          <div className="relative h-48 w-full bg-[#020409]">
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
            />

            {/* Compact Telemetry Stamp */}
            <div className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-flare font-bold">
              λ = {wavelengthUm.toFixed(2)} µm · 3D+Δt
            </div>
            <div className="pointer-events-none absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-bg/92 border border-line text-[9px] text-muted">
              {target.distance}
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
