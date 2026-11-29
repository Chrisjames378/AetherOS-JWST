import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Compass,
  ExternalLink,
  Navigation,
  Minimize2,
  Maximize2,
} from 'lucide-react';

export interface AIActionCommand {
  name: string;
  args: Record<string, unknown>;
}

export interface AIGroundingLink {
  title: string;
  uri: string;
}

export interface AetherAppContext {
  viewMode: 'landing' | 'observatory';
  currentTimeIso: string;
  realTimeIso: string;
  timeSpeed: number;
  isPaused: boolean;
  showOrbits: boolean;
  activeModal: string | null;
  selectedObject: {
    id: string;
    name: string;
    category: string;
    metric: string;
    blurb: string;
    distanceKm?: string;
    distanceMiles?: string;
    lightTime?: string;
    referenceFrame?: string;
  } | null;
  visibleLayers: string[];
}

interface NavigatorMessage {
  role: 'user' | 'model';
  text: string;
  time: string;
  actions?: AIActionCommand[];
  groundingLinks?: AIGroundingLink[];
  isError?: boolean;
}

interface AetherAINavigatorProps {
  appContext: AetherAppContext;
  onExecuteAction: (action: AIActionCommand) => string;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'What am I looking at right now?',
  'Take me to Voyager 1',
  "Show Halley's Comet in 1986",
  'Jump to Halley 2061 return',
  'Show Apophis 2029 near-miss',
  'What is happening in space right now?',
  'Open JWST 4D Optics on Orion Nebula',
];

export const AetherAINavigator: React.FC<AetherAINavigatorProps> = ({
  appContext,
  onExecuteAction,
  onClose,
}) => {
  const [messages, setMessages] = useState<NavigatorMessage[]>([
    {
      role: 'model',
      text: 'AetherAI live navigator ready. Ask me to fly anywhere in 3D, open any science tool, explain what you are looking at, or check what is happening in space right now.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const handleSendRef = useRef<(customText?: string) => void>(() => {});

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      setIsListening(false);
      if (transcript) {
        handleSendRef.current(transcript);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore cleanup stop errors
      }
    };
  }, []);

  const speak = (text: string) => {
    if (!autoSpeak || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.04;
    window.speechSynthesis.speak(utter);
  };

  const toggleMic = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  const handleSend = async (customText?: string) => {
    const query = (customText ?? input).trim();
    if (!query || isLoading) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const historySnapshot = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

    setMessages((prev) => [...prev, { role: 'user', text: query, time: nowLabel }]);
    if (!customText) setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/gemini/navigator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          conversationHistory: historySnapshot,
          appContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const actions: AIActionCommand[] = Array.isArray(data.actions) ? data.actions : [];
      const executedSummaries: string[] = [];
      for (const action of actions) {
        const summary = onExecuteAction(action);
        if (summary) executedSummaries.push(summary);
      }

      const replyText = String(data.text || 'Telemetry command completed.');
      const groundingLinks: AIGroundingLink[] = Array.isArray(data.groundingLinks)
        ? data.groundingLinks
        : [];

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: replyText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actions: executedSummaries.map((s, idx) => ({
            name: actions[idx]?.name || 'action',
            args: { summary: s },
          })),
          groundingLinks,
        },
      ]);

      speak(replyText);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: err?.message || 'Unable to reach Gemini navigator service right now.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  handleSendRef.current = handleSend;

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const contextLabel = appContext.selectedObject
    ? `${appContext.selectedObject.name} · ${appContext.selectedObject.distanceKm || appContext.selectedObject.metric}`
    : appContext.viewMode === 'landing'
    ? 'Landing Portal · Real-Time Sky Synced'
    : 'Solar System Overview · L2 Telemetry';

  if (isMinimized) {
    return (
      <aside
        aria-label="AetherAI Real-Time Space Navigator (Minimized)"
        className="pointer-events-auto fixed bottom-3 right-3 sm:right-4 z-50 flex items-center gap-2 rounded-xl border border-line bg-surface/96 px-3.5 py-2 shadow-2xl text-fg"
      >
        <Compass className="w-4 h-4 text-signal shrink-0" />
        <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
          AetherAI Guide
        </span>
        {isLoading && (
          <span className="h-2 w-2 rounded-full bg-flare animate-pulse shrink-0" />
        )}
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-8 min-w-8 px-1.5 rounded border border-line bg-bg/70 hover:bg-raised text-fg flex items-center justify-center transition-colors"
          title="Expand AI Space Guide"
          aria-label="Expand AI Space Guide"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-8 min-w-8 px-1.5 rounded text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors"
          aria-label="Close AI guide"
        >
          <X className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="AetherAI Real-Time Space Navigator"
      className="pointer-events-auto fixed inset-x-2 bottom-2 sm:inset-x-auto sm:right-4 sm:bottom-4 z-50 sm:w-[430px] max-h-[82dvh] flex flex-col rounded-xl border border-line bg-surface shadow-2xl overflow-hidden text-fg"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-bg border-b border-line">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-signal shrink-0" />
            <h2 className="text-sm font-semibold tracking-tight text-fg truncate">
              AetherAI Space Guide
            </h2>
          </div>
          <p className="text-[11px] font-mono text-muted truncate mt-0.5 tabular-nums">
            {contextLabel}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className={`min-h-10 min-w-10 px-2 rounded border text-xs flex items-center justify-center transition-colors ${
              autoSpeak
                ? 'border-signal/60 bg-signal/15 text-signal'
                : 'border-line bg-surface text-muted hover:text-fg hover:bg-raised'
            }`}
            title={autoSpeak ? 'Mute spoken answers' : 'Read AI answers aloud'}
            aria-label={autoSpeak ? 'Mute spoken answers' : 'Read AI answers aloud'}
          >
            {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            className="min-h-10 min-w-10 px-2 rounded border border-line bg-surface text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors"
            title="Minimize AI guide"
            aria-label="Minimize AI guide"
          >
            <Minimize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 px-2 rounded border border-line bg-surface text-muted hover:text-fg hover:bg-raised flex items-center justify-center transition-colors"
            aria-label="Close AI guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 bg-bg/60 border-b border-line">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => handleSend(q)}
            disabled={isLoading}
            className="min-h-9 sm:min-h-7 shrink-0 px-2.5 text-[11px] rounded border border-line bg-surface hover:bg-raised text-fg/90 hover:text-fg transition-colors whitespace-nowrap"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <div className="flex-1 min-h-[180px] overflow-y-auto p-3.5 space-y-3 text-sm leading-relaxed">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-flare text-flare-ink font-medium'
                  : m.isError
                  ? 'bg-danger/15 border border-danger/40 text-fg'
                  : 'bg-raised border border-line text-fg'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>

              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 pt-2 border-t border-line/70 space-y-1">
                  {m.actions.map((act, aIdx) => (
                    <div
                      key={aIdx}
                      className="flex items-center gap-1.5 text-[11px] font-mono text-signal"
                    >
                      <Navigation className="w-3 h-3 shrink-0" />
                      <span>{String(act.args.summary || act.name)}</span>
                    </div>
                  ))}
                </div>
              )}

              {m.groundingLinks && m.groundingLinks.length > 0 && (
                <div className="mt-2 pt-2 border-t border-line/70 space-y-1">
                  <div className="text-[10px] font-mono text-muted">Live Space Sources</div>
                  {m.groundingLinks.map((link, lIdx) => (
                    <a
                      key={lIdx}
                      href={link.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-[11px] text-signal hover:underline truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{link.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[10px] font-mono text-muted mt-1 px-1 tabular-nums">
              {m.role === 'user' ? 'You' : 'AetherAI'} · {m.time}
            </span>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs font-mono text-muted px-1">
            <span>Querying real-time space telemetry…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-2.5 bg-bg border-t border-line flex items-center gap-2"
      >
        {hasSpeechRecognition && (
          <button
            type="button"
            onClick={toggleMic}
            className={`min-h-11 min-w-11 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
              isListening
                ? 'border-danger bg-danger text-danger-ink'
                : 'border-line bg-surface hover:bg-raised text-fg'
            }`}
            title={isListening ? 'Stop voice input' : 'Speak question or command'}
            aria-label={isListening ? 'Stop voice input' : 'Speak question or command'}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about space, or say 'Fly to Saturn'…"
          className="min-h-11 flex-1 min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted focus:outline-none focus:border-signal"
        />

        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="min-h-11 px-4 rounded-lg bg-signal text-signal-ink font-semibold text-xs flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0 whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </aside>
  );
};
