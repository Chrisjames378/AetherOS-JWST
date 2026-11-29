import React, { useState } from 'react';
import { Play, Pause, RotateCcw, Search, Orbit, Compass, Minimize2, ChevronUp, Image as ImageIcon } from 'lucide-react';
import { CELESTIAL_OBJECTS, CelestialCategory, CATEGORY_LIST } from '../data/celestialCatalog';
import { HistoricalTimeline } from './HistoricalTimeline';
import { haptics } from '../utils/haptics';

interface FooterControlsProps {
  isPaused: boolean;
  onTogglePlay: () => void;
  onResetNow: () => void;
  currentTimeMs: number;
  timeSpeed: number;
  onCycleSpeed: () => void;
  showOrbits: boolean;
  onToggleOrbits: () => void;
  dateMin: number;
  dateMax: number;
  onDateChange: (newDateMs: number) => void;
  onJumpDate: (targetMs: number, targetSkyId?: string) => void;
  onSelectObject: (id: string) => void;
  activeCategories: Record<CelestialCategory, boolean>;
  onToggleCategory: (cat: CelestialCategory) => void;
  onOpenAetherosPortal?: () => void;
  onOpenLiveImagery?: () => void;
  onOpenAIGuide?: () => void;
  isAIGuideOpen?: boolean;
}

const APOPHIS_2029_MS = Date.parse('2029-04-13T21:46:00Z');
const HALLEY_1986_MS = Date.parse('1986-02-09T10:50:00Z');
const HALLEY_2061_MS = Date.parse('2061-07-28T17:00:00Z');
const METEOR_2023BU_MS = Date.parse('2023-01-27T00:27:00Z');

export const FooterControls: React.FC<FooterControlsProps> = ({
  isPaused,
  onTogglePlay,
  onResetNow,
  currentTimeMs,
  timeSpeed,
  onCycleSpeed,
  showOrbits,
  onToggleOrbits,
  dateMin,
  dateMax,
  onDateChange,
  onJumpDate,
  onSelectObject,
  activeCategories,
  onToggleCategory,
  onOpenAetherosPortal,
  onOpenLiveImagery,
  onOpenAIGuide,
  isAIGuideOpen = false,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSearchDropdown, setShowSearchDropdown] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const formattedUtc = new Date(currentTimeMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const isLive = !isPaused && timeSpeed === 1 && Math.abs(currentTimeMs - Date.now()) < 5000;

  const filteredObjects = searchQuery.trim()
    ? CELESTIAL_OBJECTS.filter((o) =>
        o.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : [];

  const formatSpeed = (s: number) => {
    if (s === 1) return '1×';
    if (s === 60) return '60×';
    if (s === 3600) return '1h/s';
    if (s === 86400) return '1d/s';
    if (s === 2592000) return '30d/s';
    if (s === 31557600) return '1y/s';
    return `${s}×`;
  };

  if (isMinimized) {
    return (
      <footer className="pointer-events-auto mx-auto mb-[max(0.75rem,env(safe-area-inset-bottom))] w-[min(100%-1rem,34rem)] border border-line bg-surface/96 shadow-2xl rounded-xl p-1.5 flex items-center justify-between gap-1.5 font-mono text-xs text-fg">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onTogglePlay();
          }}
          className="min-h-11 sm:min-h-9 px-3 bg-raised hover:bg-raised/80 rounded-lg font-semibold flex items-center gap-1.5 shrink-0"
          aria-label={isPaused ? 'Play time' : 'Pause time'}
        >
          {isPaused ? <Play className="w-3.5 h-3.5 text-signal" /> : <Pause className="w-3.5 h-3.5 text-flare" />}
          <span>{isPaused ? 'Play' : 'Pause'}</span>
        </button>

        <div className="min-w-0 flex-1 truncate text-muted text-[11px] text-center font-mono tabular-nums px-1">
          {isLive ? (
            <span className="text-signal font-semibold">Live · {formattedUtc.slice(11, 19)} UTC</span>
          ) : (
            <span>{formattedUtc.slice(0, 19)}</span>
          )}
        </div>

        {onOpenAIGuide && (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenAIGuide();
            }}
            className={`min-h-11 sm:min-h-9 px-3 rounded-lg font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
              isAIGuideOpen
                ? 'bg-signal text-signal-ink'
                : 'border border-signal/50 bg-signal/15 text-signal hover:bg-signal/25'
            }`}
            aria-label="Toggle AI Space Guide"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>AI</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setIsMinimized(false);
          }}
          className="min-h-11 sm:min-h-9 px-3 bg-flare/20 text-flare border border-flare/40 hover:bg-flare/30 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-colors"
          title="Expand Controls, Timeline & Search"
        >
          <ChevronUp className="w-4 h-4" />
          <span>Controls</span>
        </button>
      </footer>
    );
  }

  return (
    <footer className="pointer-events-auto mx-auto mb-[max(0.5rem,env(safe-area-inset-bottom))] w-[min(100%-1rem,48rem)] border border-line bg-surface/96 shadow-2xl rounded-xl overflow-hidden">
      {/* 1. MOBILE-FIRST THUMB-ZONE TIME CONTROL STRIP (>=44px touch height on mobile) */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-bg/50">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onTogglePlay();
          }}
          className="min-h-11 sm:min-h-9 px-3 text-xs font-mono font-semibold bg-raised hover:bg-raised/80 text-fg rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
          aria-label={isPaused ? 'Play time' : 'Pause time'}
        >
          {isPaused ? <Play className="w-3.5 h-3.5 text-signal" /> : <Pause className="w-3.5 h-3.5 text-flare" />}
          <span>{isPaused ? 'Play' : 'Pause'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onResetNow();
          }}
          className="min-h-11 sm:min-h-9 px-3 text-xs font-mono border border-line bg-surface hover:bg-raised text-fg rounded-lg transition-colors flex items-center gap-1 shrink-0"
          title="Reset simulation clock to current real-time UTC"
        >
          <RotateCcw className="w-3.5 h-3.5 text-muted" />
          <span>Now</span>
        </button>

        <div className="min-w-0 flex-1 truncate font-mono text-[11px] sm:text-xs text-muted text-center px-1.5 tabular-nums">
          {isLive ? (
            <span className="text-signal font-semibold">Live · {formattedUtc}</span>
          ) : (
            <span>{formattedUtc}</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            haptics.detent();
            onCycleSpeed();
          }}
          className="min-h-11 sm:min-h-9 px-3 font-mono text-xs border border-line bg-surface hover:bg-raised text-fg rounded-lg transition-colors shrink-0 tabular-nums"
          title="Cycle simulation speed"
        >
          {formatSpeed(timeSpeed)}
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onToggleOrbits();
          }}
          className={`min-h-11 sm:min-h-9 px-3 font-mono text-xs rounded-lg transition-colors flex items-center gap-1 shrink-0 ${
            showOrbits ? 'bg-signal/20 text-signal border border-signal/40' : 'border border-line bg-surface text-muted'
          }`}
          title="Toggle orbital paths"
        >
          <Orbit className="w-3.5 h-3.5" />
          <span className="hidden xs:inline sm:inline">Orbits</span>
        </button>

        {onOpenAIGuide && (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenAIGuide();
            }}
            className={`min-h-11 sm:min-h-9 px-3 font-mono text-xs rounded-lg transition-colors flex items-center gap-1 shrink-0 sm:hidden ${
              isAIGuideOpen
                ? 'bg-signal text-signal-ink font-bold'
                : 'border border-signal/50 bg-signal/15 text-signal'
            }`}
            aria-label="Open AetherAI Guide"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>AI</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setIsMinimized(true);
          }}
          className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 px-2 border border-line bg-surface hover:bg-raised text-muted hover:text-fg rounded-lg transition-colors flex items-center justify-center shrink-0"
          title="Minimize Controls & Search"
          aria-label="Minimize footer controls"
        >
          <Minimize2 className="w-4 h-4" />
        </button>
      </div>

      {/* 2. SKY DATE TIMELINE SLIDER & HISTORICAL / NEAR-MISS / VOYAGER JUMPS */}
      <div className="border-t border-line px-3 py-2 bg-bg/20 space-y-2">
        <input
          type="range"
          min={Math.min(dateMin, currentTimeMs)}
          max={Math.max(dateMax, currentTimeMs)}
          value={currentTimeMs}
          onChange={(e) => onDateChange(Number(e.target.value))}
          aria-label="Sky date timeline"
          className="w-full h-3 sm:h-2 bg-raised rounded appearance-none cursor-pointer accent-flare"
        />

        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div className="flex gap-1.5 items-center">
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onJumpDate(HALLEY_1986_MS, 'halley');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 rounded-md transition-colors whitespace-nowrap"
            >
              Halley 1986
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onJumpDate(HALLEY_2061_MS, 'halley');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-sky-500/30 bg-surface hover:bg-raised text-fg rounded-md transition-colors whitespace-nowrap"
            >
              Halley 2061
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onJumpDate(APOPHIS_2029_MS, 'apophis');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded-md transition-colors whitespace-nowrap"
            >
              Apophis 2029
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onJumpDate(METEOR_2023BU_MS, 'meteor_2023bu');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded-md transition-colors whitespace-nowrap"
            >
              2023 BU
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onSelectObject('voyager1');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-signal/40 bg-signal/10 hover:bg-signal/20 text-signal font-semibold rounded-md transition-colors whitespace-nowrap"
            >
              Voyager 1
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.selectTarget();
                onSelectObject('voyager2');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 font-semibold rounded-md transition-colors whitespace-nowrap"
            >
              Voyager 2
            </button>
            {onOpenLiveImagery && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onOpenLiveImagery();
                }}
                className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-signal/50 bg-signal/15 hover:bg-signal/25 text-signal font-bold rounded-md transition-colors whitespace-nowrap flex items-center gap-1"
              >
                <ImageIcon className="w-3 h-3" />
                <span>Live Imagery</span>
              </button>
            )}
            {onOpenAetherosPortal && (
              <button
                type="button"
                onClick={onOpenAetherosPortal}
                className="min-h-10 sm:min-h-8 px-2.5 text-[11px] font-mono border border-flare/40 bg-flare/10 hover:bg-flare/20 text-flare font-bold rounded-md transition-colors whitespace-nowrap"
              >
                AETHEROS Hub
              </button>
            )}
          </div>
          <span className="text-[10px] text-muted truncate text-right hidden md:inline shrink-0">
            VSOP87 &amp; Kepler ephemeris
          </span>
        </div>
      </div>

      {/* 2b. SCROLLABLE HISTORICAL & LAUNCH MISSION TIMELINE (JWST, Moon, Mars, SpaceX, NZ) */}
      <HistoricalTimeline currentTimeMs={currentTimeMs} onJumpDate={onJumpDate} />

      {/* 3. SEARCH BAR */}
      <div className="relative border-t border-line">
        <div className="flex items-center px-3">
          <Search className="w-4 h-4 text-muted shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchDropdown(true);
            }}
            onFocus={() => setShowSearchDropdown(true)}
            placeholder="Search Voyager, Halley, Near-Miss NEOs, planets…"
            className="min-h-11 sm:min-h-10 w-full bg-transparent px-2.5 text-sm sm:text-xs text-fg outline-none font-mono"
            aria-label="Search celestial sky"
          />
        </div>

        {/* Autocomplete Dropdown */}
        {showSearchDropdown && filteredObjects.length > 0 && (
          <div className="absolute bottom-full left-0 right-0 max-h-56 overflow-y-auto border border-line bg-surface shadow-2xl p-1.5 space-y-1 z-30 rounded-t-lg">
            {filteredObjects.slice(0, 8).map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => {
                  haptics.selectTarget();
                  onSelectObject(obj.id);
                  setSearchQuery('');
                  setShowSearchDropdown(false);
                }}
                className="w-full min-h-11 sm:min-h-9 text-left px-3 py-1.5 text-xs rounded-md hover:bg-raised transition-colors flex items-center justify-between text-fg group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: obj.color }}
                  />
                  <span className="font-semibold group-hover:text-flare transition-colors truncate">
                    {obj.name}
                  </span>
                  <span className="text-[10px] text-muted font-mono uppercase shrink-0">
                    ({obj.category})
                  </span>
                </div>
                <span className="text-[10px] font-mono text-muted ml-2 shrink-0 hidden sm:inline">
                  {obj.metric}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. MOBILE CATEGORY STRIP (includes Voyager & Near-Miss with >=44px touch targets) */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-line px-2.5 py-1.5 sm:hidden">
        {CATEGORY_LIST.map((cat) => {
          const isActive = activeCategories[cat.id];
          const isDarkMatter = cat.id === 'darkmatter';
          const isVoyager = cat.id === 'voyager';
          const isNearMiss = cat.id === 'nearmiss';
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                haptics.tap();
                onToggleCategory(cat.id);
              }}
              className={`min-h-11 shrink-0 px-3 text-xs font-mono rounded-lg transition-colors whitespace-nowrap ${
                isDarkMatter
                  ? isActive
                    ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50 font-bold'
                    : 'text-cyan-400/80 border border-cyan-500/30'
                  : isVoyager
                  ? isActive
                    ? 'bg-teal-500/20 text-signal border border-signal/50 font-bold'
                    : 'text-signal/60 border border-line/60'
                  : isNearMiss
                  ? isActive
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 font-bold'
                    : 'text-amber-300/60 border border-line/60'
                  : isActive
                  ? 'bg-raised text-fg font-semibold border border-line'
                  : 'text-muted/60 border border-transparent hover:text-muted'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
    </footer>
  );
};

