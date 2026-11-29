import React, { useState } from 'react';
import { X, Compass, HelpCircle, ChevronDown, Minimize2, Maximize2 } from 'lucide-react';

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export const AETHEROS_FAQ_ITEMS: FAQItem[] = [
  {
    id: 'devices-controls',
    category: 'Controls & Devices',
    question: 'How do I navigate the 3D universe on mobile, tablet, PC, or Mac?',
    answer:
      'On phones and tablets, drag with one finger to orbit around any target and pinch with two fingers to zoom in or pan across the Milky Way. On Windows PC and Mac, left-drag rotates, scroll wheel or two-finger trackpad pinches zoom across Solar System to Deep Space scales, right-drag pans, "/" opens the AI Guide, and "H" toggles clean Zen HUD mode.',
  },
  {
    id: 'ai-guide',
    category: 'AetherAI Space Guide',
    question: 'What can I ask the real-time AetherAI Space Guide?',
    answer:
      'You can type or speak natural requests such as "Fly to Voyager 1", "Show Halley’s Comet in 1986", "What am I looking at?", "Show Earth near-miss asteroids", "Open JWST 4D Optics on Orion Nebula", or "What is happening in space right now?". AetherAI moves your camera or simulation clock directly and explains live telemetry.',
  },
  {
    id: 'voyager-tracking',
    category: 'Voyager Interstellar',
    question: 'How does real-time Voyager 1 and Voyager 2 tracking work?',
    answer:
      'Toggle the Voyager category in the sidebar or mobile strip, or tap Voyager 1 / Voyager 2 in the preset bar. Both spacecraft compute heliocentric and Earth distances in AU and billions of kilometers in real time, alongside one-way and round-trip X-band radio light travel time, RTG power, and Canberra DSS-43 DSN link metadata.',
  },
  {
    id: 'halley-comet',
    category: 'Comets & History',
    question: 'Can I simulate 1P/Halley’s 1986 perihelion and its 2061 return?',
    answer:
      'Yes. Select 1P/Halley in search or the quick bar to inspect its historical retrograde orbital elements (q = 0.586 AU, e = 0.96714, P = 75.32 yr). Use the "1986 Perihelion" or "2061 Return" jump buttons inside the object inspector or footer timeline to watch its twin anti-solar ion and dust tails react dynamically to solar distance.',
  },
  {
    id: 'near-miss',
    category: 'Near-Miss NEOs & Meteors',
    question: 'What are the Near-Miss objects and how is Lunar Distance (LD) measured?',
    answer:
      'The Near-Miss layer tracks Earth close-approach asteroids and meteoroid streams including 99942 Apophis (31,600 km in April 2029), 367943 Duende (27,700 km in 2013), ultra-close pass 2023 BU (3,600 km), 2024 YR4, and the annual Perseid stream from Comet 109P/Swift–Tuttle. One Lunar Distance (1 LD) equals 384,400 km; passes under 0.1 LD cross inside geostationary satellite orbits.',
  },
  {
    id: 'jwst-4d',
    category: 'JWST 4D Optics',
    question: 'How do I switch from 3D space to the JWST 4D infrared viewfinder?',
    answer:
      'Tap "JWST 4D Optics" in the top bar or click "Live 4D Feed" inside any selected target’s inspector panel. You can sweep infrared wavelengths from 0.6 to 28.0 µm across NIRCam, NIRSpec, and MIRI, toggle real-time spectroscopy overlays, and monitor automatic 60 FPS Level-of-Detail (Auto-LOD) optimization.',
  },
  {
    id: 'snapshots-logbook',
    category: 'Persistence & Sharing',
    question: 'How do I save telescope snapshots and physics experiments?',
    answer:
      'Open "Observatory Ops → Mission Logbook (Firestore)" to save snapshots of your current target, UTC timestamp, gimbal attitude, and field notes across sessions. You can also explore gravitational constants and transit noise in "Science Tools → Physics Sandbox" or export spectral datasets in FITS format.',
  },
];

interface FAQModalProps {
  onClose: () => void;
  onOpenAIGuide?: () => void;
}

export const FAQModal: React.FC<FAQModalProps> = ({ onClose, onOpenAIGuide }) => {
  const [isMinimized, setIsMinimized] = useState(false);

  if (isMinimized) {
    return (
      <div className="fixed bottom-3 right-3 sm:right-4 z-50 flex items-center gap-2 rounded-xl border border-line bg-surface/96 px-3.5 py-2 shadow-2xl font-mono text-xs text-fg pointer-events-auto">
        <HelpCircle className="w-4 h-4 text-signal shrink-0" />
        <span className="font-bold text-fg tracking-tight whitespace-nowrap">Observatory FAQ</span>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-8 min-w-8 px-1.5 rounded border border-line bg-bg/70 hover:bg-raised text-fg flex items-center justify-center transition-colors"
          title="Restore FAQ"
          aria-label="Restore FAQ"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-8 min-w-8 px-1.5 rounded text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors"
          aria-label="Close FAQ"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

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

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-raised text-muted hover:text-fg transition-colors"
              title="Minimize FAQ"
              aria-label="Minimize FAQ"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-raised text-muted hover:text-fg transition-colors"
              aria-label="Close FAQ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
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
