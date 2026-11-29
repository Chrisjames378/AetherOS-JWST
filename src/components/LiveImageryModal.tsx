import React, { useState, useEffect } from 'react';
import {
  Camera,
  ExternalLink,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Globe,
  Compass,
} from 'lucide-react';
import { ModalWrapper } from './tools/ModalWrapper';
import {
  IngestedSpaceImage,
  LiveImageryBundle,
  fetchLiveImagery,
} from '../utils/liveImagery';
import { haptics } from '../utils/haptics';

interface LiveImageryModalProps {
  initialTarget?: string;
  onClose: () => void;
  onInspectInViewfinder: (targetId: string, imageUrl: string) => void;
}

const QUICK_INGEST_PRESETS: Array<{ label: string; query: string; viewfinderId: string }> = [
  { label: 'JWST Webb', query: 'jwst', viewfinderId: 'orion_m42_target' },
  { label: 'Carina Cliffs', query: 'carina', viewfinderId: 'carina' },
  { label: 'Orion M42', query: 'orion_m42_target', viewfinderId: 'orion_m42_target' },
  { label: 'SMACS 0723', query: 'smacs0723', viewfinderId: 'smacs0723' },
  { label: 'Voyager 1', query: 'voyager1', viewfinderId: 'voyager1_target' },
  { label: 'Halley', query: 'halley', viewfinderId: 'halley_target' },
  { label: 'M87*', query: 'm87', viewfinderId: 'm87jet' },
  { label: 'Saturn', query: 'saturn', viewfinderId: 'saturn_target' },
  { label: 'Jupiter', query: 'jupiter', viewfinderId: 'jupiter_aurora' },
  { label: 'Mars', query: 'mars', viewfinderId: 'milkyway_core_target' },
  { label: 'Artemis II', query: 'artemis2', viewfinderId: 'smacs0723' },
  { label: 'MethaneSAT', query: 'methane_sat', viewfinderId: 'k218b_target' },
];

function ImageFrameWithFallback({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-bg/90 text-muted p-4 text-center ${
          className || ''
        }`}
      >
        <ImageIcon className="w-6 h-6 mb-1.5 text-muted/70" />
        <span className="font-mono text-[10px]">Telemetry plate momentarily unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const LiveImageryModal: React.FC<LiveImageryModalProps> = ({
  initialTarget = 'jwst',
  onClose,
  onInspectInViewfinder,
}) => {
  const [searchInput, setSearchInput] = useState<string>(initialTarget);
  const [activeQuery, setActiveQuery] = useState<string>(initialTarget);
  const [activeViewfinderId, setActiveViewfinderId] = useState<string>('orion_m42_target');
  const [bundle, setBundle] = useState<LiveImageryBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [spotlight, setSpotlight] = useState<IngestedSpaceImage | null>(null);
  const [tab, setTab] = useState<'feeds' | 'archive'>('feeds');

  const loadBundle = async (query: string, force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLiveImagery(query, force);
      setBundle(data);
      const firstChoice = data.liveFeeds[0] || data.targetImages[0] || null;
      setSpotlight((prev) => {
        if (prev) {
          const stillInFeeds = data.liveFeeds.find((x) => x.id === prev.id);
          const stillInTarget = data.targetImages.find((x) => x.id === prev.id);
          if (stillInFeeds) return stillInFeeds;
          if (stillInTarget) return stillInTarget;
        }
        return firstChoice;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest real-time space imagery');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBundle(activeQuery, false);
  }, [activeQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    haptics.tap();
    setActiveQuery(trimmed);
    setTab('archive');
  };

  const activeItems = tab === 'feeds' ? bundle?.liveFeeds || [] : bundle?.targetImages || [];

  return (
    <ModalWrapper
      title="Real-Time Space Imagery Ingestion"
      badge="SDO · EPIC · NOAA · NASA"
      widthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="space-y-4 font-mono text-xs">
        {/* Search + Refresh Bar */}
        <div className="flex flex-col sm:flex-row gap-2">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2 min-w-0">
            <div className="flex items-center flex-1 min-w-0 border border-line bg-bg rounded-lg px-2.5">
              <Search className="w-4 h-4 text-muted shrink-0" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search NASA archive (e.g. Webb Carina, Voyager, Mars, Halley)..."
                className="min-h-10 w-full bg-transparent px-2 text-xs text-fg outline-none"
                aria-label="Search NASA imagery archive"
              />
            </div>
            <button
              type="submit"
              className="min-h-10 px-4 rounded-lg bg-flare text-flare-ink font-bold hover:opacity-90 transition-opacity shrink-0 whitespace-nowrap"
            >
              Ingest
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              void loadBundle(activeQuery, true);
            }}
            disabled={loading}
            className="min-h-10 px-3 rounded-lg border border-line bg-raised hover:bg-bg text-fg flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-signal ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Ingesting...' : 'Refresh Feeds'}</span>
          </button>
        </div>

        {/* Quick Target Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {QUICK_INGEST_PRESETS.map((preset) => {
            const isSelected = activeQuery.toLowerCase() === preset.query.toLowerCase();
            return (
              <button
                key={preset.query}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setSearchInput(preset.query);
                  setActiveQuery(preset.query);
                  setActiveViewfinderId(preset.viewfinderId);
                  setTab('archive');
                }}
                className={`min-h-9 px-2.5 rounded-md border text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'border-signal bg-signal/15 text-signal font-bold'
                    : 'border-line bg-bg/70 text-muted hover:text-fg'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Source Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setTab('feeds');
              }}
              className={`min-h-9 px-3 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'feeds'
                  ? 'bg-signal text-signal-ink'
                  : 'border border-line bg-bg text-muted hover:text-fg'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Live SDO / EPIC / SWPC ({bundle?.liveFeeds.length ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setTab('archive');
              }}
              className={`min-h-9 px-3 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'archive'
                  ? 'bg-flare text-flare-ink'
                  : 'border border-line bg-bg text-muted hover:text-fg'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>NASA Target Observations ({bundle?.targetImages.length ?? 0})</span>
            </button>
          </div>

          {bundle && (
            <span className="hidden md:inline text-[10px] text-muted tabular-nums">
              Ingested {bundle.generatedAt.replace('T', ' ').slice(0, 19)} UTC
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-danger/40 bg-danger/10 p-3 text-danger">
            {error}
          </div>
        )}

        {/* Active Spotlight Plate Viewer */}
        {spotlight && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-xl border border-line bg-bg/90 p-3">
            <div className="lg:col-span-7 relative rounded-lg overflow-hidden border border-line bg-black aspect-video flex items-center justify-center">
              <ImageFrameWithFallback
                src={spotlight.imageUrl}
                alt={spotlight.title}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] text-signal">
                  <span>{spotlight.instrument}</span>
                  {spotlight.nasaId && <span className="text-muted">ID: {spotlight.nasaId}</span>}
                </div>
                <h3 className="text-sm font-bold text-fg leading-snug">{spotlight.title}</h3>
                <p className="font-sans text-xs text-muted leading-relaxed">
                  {spotlight.description || 'Real-time observatory plate ingested via NASA/NOAA gateway.'}
                </p>

                <div className="pt-2 border-t border-line/60 space-y-1 text-[11px] text-muted tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span>Source:</span>
                    <span className="text-fg truncate">{spotlight.source}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Captured:</span>
                    <span className="text-fg">
                      {spotlight.capturedAt ? spotlight.capturedAt.replace('T', ' ').slice(0, 19) + ' UTC' : 'Live'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.selectTarget();
                    onInspectInViewfinder(activeViewfinderId, spotlight.imageUrl);
                  }}
                  className="min-h-11 flex-1 px-3 py-2 rounded-lg bg-signal text-signal-ink font-bold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Compass className="w-4 h-4" />
                  <span>Inspect in 4D Viewfinder</span>
                </button>
                <a
                  href={spotlight.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-11 px-3 py-2 rounded-lg border border-line bg-surface hover:bg-raised text-fg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-flare" />
                  <span>NASA Source</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Grid of Live Feeds / Target Plates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeItems.map((item) => {
            const isSelected = spotlight?.id === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-lg border overflow-hidden flex flex-col transition-colors ${
                  isSelected
                    ? 'border-signal bg-raised/70'
                    : 'border-line bg-bg/70 hover:bg-raised/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setSpotlight(item);
                  }}
                  className="text-left flex-1 flex flex-col"
                >
                  <div className="h-36 w-full bg-black overflow-hidden border-b border-line/60">
                    <ImageFrameWithFallback
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2.5 space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] text-signal">
                      <span className="truncate">{item.instrument}</span>
                      {item.category === 'earth' && <Globe className="w-3 h-3 shrink-0" />}
                      {item.category === 'solar' && <Sun className="w-3 h-3 shrink-0 text-flare" />}
                    </div>
                    <div className="text-xs font-semibold text-fg line-clamp-2">{item.title}</div>
                  </div>
                </button>

                <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selectTarget();
                      onInspectInViewfinder(activeViewfinderId, item.imageUrl);
                    }}
                    className="min-h-8 flex-1 px-2 rounded border border-flare/40 bg-flare/10 hover:bg-flare/20 text-flare text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Project to 4D</span>
                  </button>
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-8 px-2 rounded border border-line bg-surface hover:bg-raised text-muted hover:text-fg flex items-center justify-center"
                    title="Open NASA archive detail"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ModalWrapper>
  );
};
