import React, { useEffect, useState } from 'react';
import { Radio, RefreshCw } from 'lucide-react';
import { useLiveSpaceTelemetry } from '../hooks/useLiveSpaceTelemetry';

interface WSStatusBadgeProps {
  onClick?: () => void;
}

export const WSStatusBadge: React.FC<WSStatusBadgeProps> = ({ onClick }) => {
  const { data, status, clockOffsetMs } = useLiveSpaceTelemetry();
  const [utcNow, setUtcNow] = useState<string>(() => new Date().toISOString().slice(11, 19));

  useEffect(() => {
    const id = setInterval(() => {
      setUtcNow(new Date(Date.now() + clockOffsetMs).toISOString().slice(11, 19));
    }, 1000);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  const isLive = status === 'live';
  const activeFeedsCount = data
    ? [data.sourceHealth.swpc, data.sourceHealth.iss, data.sourceHealth.dsn].filter(Boolean).length
    : 0;

  const badgeTitle = data
    ? `Live SSE Telemetry · SWPC ${data.sourceHealth.swpc ? 'OK' : 'N/A'} · ISS ${
        data.sourceHealth.iss ? 'OK' : 'N/A'
      } · DSN ${data.sourceHealth.dsn ? 'OK' : 'N/A'}`
    : 'Connecting to real-time space telemetry stream';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-9 px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors flex items-center gap-2 shadow-lg whitespace-nowrap shrink-0 tabular-nums ${
        isLive
          ? 'border-signal/40 bg-surface/94 text-signal hover:bg-raised'
          : 'border-amber-500/40 bg-amber-950/40 text-amber-300'
      }`}
      title={badgeTitle}
    >
      {isLive ? (
        <Radio className="w-3.5 h-3.5 text-signal shrink-0" />
      ) : (
        <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
      )}
      <span className="font-bold uppercase tracking-wider text-[11px]">
        {isLive ? `LIVE · ${utcNow} UTC` : 'SYNCING SSE'}
      </span>
      {isLive && data && (
        <span className="hidden xl:inline text-[10px] text-muted">
          {data.spaceWeather.solarWindSpeedKmS ? `${data.spaceWeather.solarWindSpeedKmS}km/s` : `${activeFeedsCount}/3 feeds`}
        </span>
      )}
    </button>
  );
};
