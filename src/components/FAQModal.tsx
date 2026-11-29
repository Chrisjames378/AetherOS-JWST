import React from 'react';
import { X, Compass, HelpCircle, ChevronDown } from 'lucide-react';

import { AETHEROS_FAQ_ITEMS } from '../data/faq.js';
export { AETHEROS_FAQ_ITEMS } from '../data/faq.js';
export type { FAQItem } from '../data/faq.js';

interface FAQModalProps {
  onClose: () => void;
  onOpenAIGuide?: () => void;
}

export const FAQModal: React.FC<FAQModalProps> = ({ onClose, onOpenAIGuide }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Observatory FAQ & Quick Guide"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] sm:rounded-xl rounded-t-xl border border-line bg-surface shadow-2xl flex flex-col overflow-hidden text-fg">
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-bg border-b border-line">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-signal shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight">
                Observatory FAQ &amp; Quick Guide
              </h2>
              <p className="text-[11px] font-mono text-muted">
                Touch, Desktop, Voyager, Halley 1986/2061, Near-Miss NEOs &amp; 4D Optics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-raised text-muted hover:text-fg transition-colors"
            aria-label="Close FAQ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {AETHEROS_FAQ_ITEMS.map((item, idx) => (
            <details
              key={item.id}
              open={idx === 0}
              className="group rounded-lg border border-line bg-bg/60 open:bg-raised/60 transition-colors"
            >
              <summary className="min-h-11 px-3.5 py-2.5 cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-fg select-none">
                <div className="space-y-0.5">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-signal">
                    {item.category}
                  </span>
                  <span>{item.question}</span>
                </div>
                <ChevronDown className="w-4 h-4 text-muted shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-3.5 pb-3.5 pt-1 text-xs sm:text-sm leading-relaxed text-muted border-t border-line/50">
                {item.answer}
              </div>
            </details>
          ))}
        </div>

        <div className="px-4 py-3 bg-bg border-t border-line flex flex-wrap items-center justify-between gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span className="text-xs text-muted">Need live help? Ask AetherAI directly.</span>
          <div className="flex items-center gap-2">
            {onOpenAIGuide && (
              <button
                type="button"
                onClick={onOpenAIGuide}
                className="min-h-11 px-4 rounded-lg bg-signal text-signal-ink font-semibold text-xs flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <Compass className="w-4 h-4" />
                <span>Ask AI Guide</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 rounded-lg border border-line bg-surface hover:bg-raised text-fg text-xs font-medium transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
