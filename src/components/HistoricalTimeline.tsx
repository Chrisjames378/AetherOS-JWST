import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarClock, ChevronDown, ChevronUp, Navigation } from 'lucide-react';
import { MISSION_MILESTONES, MissionMilestone } from '../data/missionTimeline';
import { haptics } from '../utils/haptics';

interface HistoricalTimelineProps {
  currentTimeMs: number;
  onJumpDate: (targetMs: number, targetSkyId?: string) => void;
}

export const HistoricalTimeline: React.FC<HistoricalTimelineProps> = ({
  currentTimeMs,
  onJumpDate,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState<'all' | MissionMilestone['category']>('all');
  const [isOpen, setIsOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const visibleMilestones =
    filter === 'all'
      ? MISSION_MILESTONES
      : MISSION_MILESTONES.filter((m) => m.category === filter);

  const scrollTrack = (direction: 'left' | 'right') => {
    haptics.tap();
    if (!scrollRef.current) return;
    const offset = direction === 'left' ? -280 : 280;
    scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <div className="border-t border-line bg-bg/45 font-mono text-fg">
      {/* HEADER / COLLAPSE BAR */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setIsOpen((prev) => !prev);
          }}
          className="min-h-8 flex items-center gap-1.5 text-[11px] font-semibold text-flare hover:text-fg transition-colors"
          aria-expanded={isOpen}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Historical &amp; Launch Mission Timeline ({MISSION_MILESTONES.length})</span>
          {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-muted" />}
        </button>

        {isOpen && (
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'jwst', label: 'JWST' },
                { id: 'moon', label: 'Moon' },
                { id: 'mars', label: 'Mars' },
                { id: 'spacex', label: 'SpaceX' },
                { id: 'nz', label: 'NZ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setFilter(tab.id);
                }}
                className={`min-h-7 px-2 text-[10px] rounded transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-flare text-flare-ink font-bold'
                    : 'text-muted hover:text-fg hover:bg-raised'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <div className="hidden sm:flex items-center gap-0.5 pl-1 border-l border-line/60">
              <button
                type="button"
                onClick={() => scrollTrack('left')}
                className="min-h-7 min-w-7 flex items-center justify-center rounded hover:bg-raised text-muted hover:text-fg"
                aria-label="Scroll timeline left"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack('right')}
                className="min-h-7 min-w-7 flex items-center justify-center rounded hover:bg-raised text-muted hover:text-fg"
                aria-label="Scroll timeline right"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* HORIZONTAL SCROLLABLE MILESTONES TRACK */}
      {isOpen && (
        <div
          ref={scrollRef}
          className="flex items-stretch gap-2 overflow-x-auto px-3 pb-2.5 pt-0.5 scroll-smooth"
        >
          {visibleMilestones.map((m) => {
            const ms = Date.parse(m.isoDate);
            const isNearCurrent = Math.abs(currentTimeMs - ms) < 3 * 86400000;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  haptics.selectTarget();
                  onJumpDate(ms, m.targetId);
                }}
                className={`w-56 shrink-0 rounded-lg border p-2 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                  isNearCurrent
                    ? 'border-signal bg-signal/15'
                    : 'border-line/70 bg-surface/85 hover:bg-raised hover:border-line'
                }`}
                title={`${m.summary} — Click to jump simulation to ${m.dateLabel}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
                    <span className={isNearCurrent ? 'text-signal font-bold' : 'text-flare font-semibold'}>
                      {m.dateLabel}
                    </span>
                    <span className="text-muted truncate max-w-[115px]">{m.agency}</span>
                  </div>
                  <div className="text-[11px] font-bold text-fg mt-0.5 truncate">{m.title}</div>
                  <p className="text-[10px] text-muted line-clamp-2 leading-snug mt-0.5">{m.summary}</p>
                </div>

                <div className="flex items-center justify-between text-[10px] text-signal pt-1 border-t border-line/40">
                  <span>Jump to epoch</span>
                  <Navigation className="w-3 h-3" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
