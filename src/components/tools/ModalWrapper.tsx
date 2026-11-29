import React, { useState } from 'react';
import { X, Minimize2, Maximize2, Activity } from 'lucide-react';

interface ModalWrapperProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  isOpen?: boolean;
  badge?: string;
  widthClass?: string;
}

export const ModalWrapper: React.FC<ModalWrapperProps> = ({
  title,
  onClose,
  children,
  isOpen = true,
  badge,
  widthClass = 'max-w-2xl',
}) => {
  const [isMinimized, setIsMinimized] = useState(false);

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-3 right-3 sm:right-4 z-50 flex items-center gap-2 rounded-xl border border-line bg-surface/96 px-3.5 py-2 shadow-2xl pointer-events-auto font-mono text-xs text-fg max-w-[calc(100vw-1.5rem)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Activity className="w-3.5 h-3.5 text-flare shrink-0" />
        <span className="tracking-wider text-flare uppercase font-bold truncate max-w-[180px] sm:max-w-[260px]">
          {title}
        </span>
        {badge && (
          <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-signal/15 border border-signal/30 text-[10px] text-signal shrink-0">
            {badge}
          </span>
        )}
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-8 min-w-8 px-1.5 rounded border border-line bg-bg/70 hover:bg-raised text-fg flex items-center justify-center transition-colors shrink-0"
          title="Restore window"
          aria-label="Restore window"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-8 min-w-8 px-1.5 rounded text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors shrink-0"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 pointer-events-auto">
      <div
        className={`w-full ${widthClass} max-h-[90vh] flex flex-col border border-line bg-surface/98 shadow-2xl rounded-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 bg-bg/60">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-3.5 h-3.5 text-flare shrink-0" />
            <h2 className="font-mono text-xs tracking-widest text-flare uppercase truncate">
              {title}
            </h2>
            {badge && (
              <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-signal/15 border border-signal/30 font-mono text-[10px] text-signal shrink-0">
                {badge}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="min-h-9 min-w-9 px-2 text-sm text-muted hover:text-fg hover:bg-raised transition-colors rounded flex items-center justify-center"
              title="Minimize window"
              aria-label="Minimize window"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 min-w-9 px-2 text-sm text-muted hover:text-fg hover:bg-raised transition-colors rounded flex items-center justify-center"
              aria-label="Close window"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto min-h-0 flex-1 space-y-4">
          {children}
        </div>
      </div>
    </div>
  );
};
