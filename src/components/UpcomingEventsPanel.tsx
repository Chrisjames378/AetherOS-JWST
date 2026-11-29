import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  RefreshCw,
  Calendar,
  Sun,
  Moon,
  Sparkles,
  Orbit,
  Zap,
  Navigation,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { haptics } from '../utils/haptics';

interface SpaceWeatherAlert {
  id: string;
  issuedAt: string;
  message: string;
}

interface SpaceWeatherSnapshot {
  source: string;
  liveAvailable: boolean;
  kpIndex: number | null;
  geomagneticScale: string;
  kpTimestamp: string | null;
  xrayFlux: number | null;
  xrayClass: string | null;
  xrayTimestamp: string | null;
  alerts: SpaceWeatherAlert[];
}

export interface AstronomicalEventItem {
  id: string;
  category: 'eclipse' | 'alignment' | 'meteor';
  title: string;
  subtitle: string;
  isoDate: string;
  daysAway: number;
  targetId: string;
  badge: string;
  details: string;
}

interface UpcomingEventsResponse {
  generatedAt: string;
  spaceWeather: SpaceWeatherSnapshot;
  events: AstronomicalEventItem[];
}

interface UpcomingEventsPanelProps {
  onClose: () => void;
  onJumpToEvent: (isoDate: string, targetId: string) => void;
}

function formatCountdown(daysAway: number): string {
  if (Math.abs(daysAway) < 1) return 'Today / Active';
  if (daysAway < 0) return `${Math.abs(Math.round(daysAway))}d ago`;
  if (daysAway < 2) return 'Tomorrow';
  if (daysAway < 60) return `in ${Math.round(daysAway)} days`;
  const months = daysAway / 30.4375;
  if (months < 18) return `in ${months.toFixed(1)} mo`;
  return `in ${(daysAway / 365.25).toFixed(1)} yr`;
}

export const UpcomingEventsPanel: React.FC<UpcomingEventsPanelProps> = ({
  onClose,
  onJumpToEvent,
}) => {
  const [data, setData] = useState<UpcomingEventsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'eclipse' | 'alignment' | 'meteor'>('all');
  const [showAlerts, setShowAlerts] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/space/upcoming-events');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json: UpcomingEventsResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach space weather & ephemeris feed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filteredEvents = (data?.events || []).filter((ev) =>
    activeTab === 'all' ? true : ev.category === activeTab
  );

  const sw = data?.spaceWeather;
  const kpHigh = sw?.kpIndex !== null && sw?.kpIndex !== undefined && sw.kpIndex >= 5;

  if (isMinimized) {
    return (
      <aside className="pointer-events-auto mb-3 self-start flex items-center gap-2 rounded-xl border border-line bg-surface/96 px-3 py-2 shadow-2xl font-mono text-xs text-fg">
        <Calendar className="w-3.5 h-3.5 text-flare shrink-0" />
        <span className="font-bold text-flare uppercase tracking-wider">Events</span>
        <span className="text-[11px] text-muted tabular-nums">
          {filteredEvents.length} · Kp {sw?.kpIndex ?? '--'}
        </span>
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setIsMinimized(false);
          }}
          className="min-h-8 min-w-8 px-1.5 rounded border border-line bg-bg/70 hover:bg-raised text-fg flex items-center justify-center transition-colors"
          title="Expand Astronomical Events panel"
          aria-label="Expand Astronomical Events panel"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onClose();
          }}
          className="min-h-8 min-w-8 px-1.5 rounded text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors"
          aria-label="Close upcoming astronomical events panel"
        >
          <X className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="pointer-events-auto mb-3 flex max-h-[72vh] sm:max-h-[78vh] w-full max-w-xl flex-col self-start border border-line bg-surface/96 shadow-2xl rounded-xl overflow-hidden font-mono text-fg">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5 border-b border-line bg-bg/60">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-flare shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xs tracking-widest text-flare font-bold uppercase truncate">
              UPCOMING ASTRONOMICAL EVENTS
            </h2>
            <p className="text-[10px] text-muted truncate">
              NOAA SWPC Space Weather · Real-Time Orbital Ephemeris
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              loadEvents();
            }}
            disabled={loading}
            className="min-h-9 min-w-9 px-2 text-xs text-muted hover:text-fg hover:bg-raised border border-line/70 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
            title="Refresh NOAA SWPC & Astronomical Events"
            aria-label="Refresh astronomical events"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-signal' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setIsMinimized(true);
            }}
            className="min-h-9 min-w-9 px-2 text-sm text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors flex items-center justify-center"
            title="Minimize upcoming astronomical events panel"
            aria-label="Minimize upcoming astronomical events panel"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            className="min-h-9 min-w-9 px-2 text-sm text-muted hover:text-fg hover:bg-raised rounded-lg transition-colors flex items-center justify-center"
            aria-label="Close upcoming astronomical events panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* LIVE NOAA SWPC SPACE WEATHER STRIP */}
      <div className="px-4 py-2.5 border-b border-line bg-bg/40 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-amber-400" />
            {sw?.source || 'NOAA Space Weather Prediction Center (SWPC)'}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded border font-semibold uppercase ${
              sw?.liveAvailable
                ? 'border-signal/40 bg-signal/15 text-signal'
                : 'border-line bg-raised text-muted'
            }`}
          >
            {sw?.liveAvailable ? 'SWPC Live' : loading ? 'Polling...' : 'Ephemeris Only'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] tabular-nums">
          <div className="rounded-lg border border-line/70 bg-surface/80 p-2">
            <span className="text-[10px] text-muted block">Planetary Kp Index</span>
            <span className={`text-sm font-bold ${kpHigh ? 'text-amber-300' : 'text-signal'}`}>
              {sw?.kpIndex !== null && sw?.kpIndex !== undefined ? `Kp ${sw.kpIndex}` : 'N/A'}
            </span>
            <span className="text-[10px] text-muted block truncate">{sw?.geomagneticScale || 'Pending'}</span>
          </div>

          <div className="rounded-lg border border-line/70 bg-surface/80 p-2">
            <span className="text-[10px] text-muted block">GOES Solar X-Ray</span>
            <span className="text-sm font-bold text-flare">{sw?.xrayClass || 'N/A'}</span>
            <span className="text-[10px] text-muted block truncate">
              {sw?.xrayFlux ? `${sw.xrayFlux.toExponential(1)} W/m²` : '0.1–0.8 nm band'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setShowAlerts((v) => !v);
            }}
            className="col-span-2 sm:col-span-1 rounded-lg border border-line/70 bg-surface/80 hover:bg-raised p-2 text-left transition-colors flex items-center justify-between"
          >
            <div>
              <span className="text-[10px] text-muted block">SWPC Bulletins</span>
              <span className="text-xs font-bold text-fg">
                {sw?.alerts?.length || 0} Active Notices
              </span>
            </div>
            {showAlerts ? (
              <ChevronUp className="w-4 h-4 text-muted shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted shrink-0" />
            )}
          </button>
        </div>

        {showAlerts && sw && (
          <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1">
            {sw.alerts.length === 0 ? (
              <div className="text-[11px] text-muted bg-surface/60 border border-line/50 rounded p-2">
                No live SWPC storm bulletins returned right now.
              </div>
            ) : (
              sw.alerts.map((al) => (
                <div
                  key={`${al.id}-${al.issuedAt}`}
                  className="text-[10px] bg-surface/90 border border-line/60 rounded p-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between text-amber-300 font-semibold">
                    <span>{al.id}</span>
                    <span className="text-muted font-normal">{al.issuedAt}</span>
                  </div>
                  <p className="text-muted whitespace-pre-line leading-relaxed">{al.message}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* CATEGORY TABS */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-line bg-bg/30 overflow-x-auto text-xs">
        {(
          [
            { id: 'all', label: 'All Events' },
            { id: 'eclipse', label: 'Eclipses' },
            { id: 'alignment', label: 'Alignments' },
            { id: 'meteor', label: 'Meteor Showers' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              haptics.tap();
              setActiveTab(tab.id);
            }}
            className={`min-h-10 sm:min-h-8 px-3 rounded-lg transition-colors whitespace-nowrap font-semibold ${
              activeTab === tab.id
                ? 'bg-flare text-flare-ink'
                : 'border border-line/70 bg-surface text-muted hover:text-fg hover:bg-raised'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* EVENT FEED LIST */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {loading && !data && (
          <div className="py-10 text-center text-xs text-muted">
            Computing upcoming eclipses, planetary alignments, and polling NOAA SWPC...
          </div>
        )}

        {error && !data && (
          <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {filteredEvents.map((ev) => {
          const isSolar = ev.category === 'eclipse' && ev.targetId === 'sun';
          const isLunar = ev.category === 'eclipse' && ev.targetId === 'moon';
          const isAlignment = ev.category === 'alignment';
          return (
            <div
              key={ev.id}
              className="rounded-xl border border-line bg-bg/65 p-3 space-y-2 hover:border-line/90 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="p-1.5 rounded-lg bg-surface border border-line shrink-0 mt-0.5">
                    {isSolar ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : isLunar ? (
                      <Moon className="w-4 h-4 text-sky-300" />
                    ) : isAlignment ? (
                      <Orbit className="w-4 h-4 text-signal" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-cyan-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-fg">{ev.title}</h3>
                      <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-raised border border-line text-amber-300 uppercase">
                        {ev.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted mt-0.5">{ev.subtitle}</p>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-[11px] font-bold text-signal block">
                    {formatCountdown(ev.daysAway)}
                  </span>
                  <span className="text-[10px] text-muted block">
                    {ev.isoDate.slice(0, 10)} UTC
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-muted/90 leading-relaxed">{ev.details}</p>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/50">
                <span className="text-[10px] text-muted tabular-nums">
                  {ev.isoDate.replace('T', ' ').slice(0, 16)} UTC
                </span>
                <button
                  type="button"
                  onClick={() => {
                    haptics.selectTarget();
                    onJumpToEvent(ev.isoDate, ev.targetId);
                  }}
                  className="min-h-10 sm:min-h-8 px-3 rounded-lg bg-signal/15 hover:bg-signal/25 border border-signal/50 text-signal font-bold text-[11px] flex items-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Simulate &amp; Fly
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
