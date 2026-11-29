import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bookmark,
  Check,
  Compass,
  Copy,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CELESTIAL_OBJECTS } from '../data/celestialCatalog';
import { db } from '../lib/firebase';
import { haptics } from '../utils/haptics';
import {
  buildResearchLogMarkdown,
  computeTargetCoordinatesAndTelemetry,
  downloadMarkdownReport,
  downloadPdfReport,
  formatDeclination,
  formatRightAscension,
  loadLocalResearchLogs,
  ResearchLogEntry,
  saveLocalResearchLogs,
} from '../utils/researchLogExport';
import { useAuth } from './AuthContext';

interface ResearchLogModalProps {
  onClose: () => void;
  currentTargetId: string;
  currentTimeMs: number;
  gimbalAttitude: {
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
  };
  activeWavelengthUm?: number;
  onJumpToEntry: (targetId: string, timeMs: number) => void;
}

const PRESET_TAGS = ['JWST-4D', 'Spectroscopy', 'Voyager', 'Comet', 'Near-Miss', 'Galactic'];

export const ResearchLogModal: React.FC<ResearchLogModalProps> = ({
  onClose,
  currentTargetId,
  currentTimeMs,
  gimbalAttitude,
  activeWavelengthUm,
  onJumpToEntry,
}) => {
  const { user } = useAuth();
  const [isMinimized, setIsMinimized] = useState(false);

  const [entries, setEntries] = useState<ResearchLogEntry[]>(() => loadLocalResearchLogs());
  const [targetPickId, setTargetPickId] = useState<string>(currentTargetId || 'jwst');
  const [useCustomCoords, setUseCustomCoords] = useState<boolean>(false);
  const [customRaDeg, setCustomRaDeg] = useState<string>('83.822');
  const [customDecDeg, setCustomDecDeg] = useState<string>('-5.391');

  const [titleInput, setTitleInput] = useState<string>('');
  const [notesInput, setNotesInput] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['JWST-4D']);
  const [attachTelemetry, setAttachTelemetry] = useState<boolean>(true);
  const [bookmarkOnSave, setBookmarkOnSave] = useState<boolean>(true);

  const [filterMode, setFilterMode] = useState<'all' | 'bookmarked'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState<boolean>(false);

  useEffect(() => {
    if (currentTargetId) {
      setTargetPickId(currentTargetId);
    }
  }, [currentTargetId]);

  // Persist local entries automatically
  useEffect(() => {
    saveLocalResearchLogs(entries);
  }, [entries]);

  // Optional Firestore sync for signed-in users
  useEffect(() => {
    if (!user) return;
    try {
      const q = query(collection(db, 'research_logs'), where('userId', '==', user.uid));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const cloudEntries: ResearchLogEntry[] = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data() as Omit<ResearchLogEntry, 'id'>;
            cloudEntries.push({ ...data, id: docSnap.id });
          });
          if (cloudEntries.length > 0) {
            setEntries((prev) => {
              const merged = new Map<string, ResearchLogEntry>();
              prev.forEach((item) => merged.set(item.id, item));
              cloudEntries.forEach((item) => merged.set(item.id, item));
              return Array.from(merged.values()).sort(
                (a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso)
              );
            });
          }
        },
        () => {
          // Local research log continues seamlessly if offline or permissions pending
        }
      );
      return () => unsub();
    } catch {
      return undefined;
    }
  }, [user]);

  const liveSnapshot = useMemo(() => {
    const base = computeTargetCoordinatesAndTelemetry(
      targetPickId,
      currentTimeMs,
      gimbalAttitude,
      activeWavelengthUm
        ? {
            wavelengthUm: activeWavelengthUm,
            spectralBand: activeWavelengthUm < 5 ? 'NIRCam/NIRSpec' : 'MIRI Mid-IR',
          }
        : undefined
    );

    if (useCustomCoords) {
      const raVal = Number.parseFloat(customRaDeg);
      const decVal = Number.parseFloat(customDecDeg);
      if (Number.isFinite(raVal) && Number.isFinite(decVal)) {
        const clampedDec = Math.max(-90, Math.min(90, decVal));
        const normRa = ((raVal % 360) + 360) % 360;
        base.coordinates = {
          ...base.coordinates,
          raDeg: Number(normRa.toFixed(4)),
          decDeg: Number(clampedDec.toFixed(4)),
          raFormatted: formatRightAscension(normRa),
          decFormatted: formatDeclination(clampedDec),
          frameLabel: 'Custom J2000 Sky Bookmark',
        };
      }
    }
    return base;
  }, [targetPickId, currentTimeMs, gimbalAttitude, activeWavelengthUm, useCustomCoords, customRaDeg, customDecDeg]);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3000);
  };

  const handleToggleTag = (tag: string) => {
    haptics.tap();
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    haptics.selectTarget();

    const id = `rlog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const telemetryBlock = attachTelemetry
      ? liveSnapshot.telemetry
      : {
          distanceKm: 'N/A (Coordinate-only bookmark)',
          distanceMiles: 'N/A',
          lightTime: 'N/A',
          referenceFrame: liveSnapshot.coordinates.frameLabel,
          pitchDeg: 0,
          yawDeg: 0,
          rollDeg: 0,
          solarGalacticArm: liveSnapshot.telemetry.solarGalacticArm,
        };

    const newEntry: ResearchLogEntry = {
      id,
      userId: user?.uid,
      title:
        titleInput.trim() ||
        `${liveSnapshot.targetName} @ ${liveSnapshot.coordinates.raFormatted}`,
      notes:
        notesInput.trim() ||
        `Bookmarked celestial coordinate at ${liveSnapshot.coordinates.raFormatted}, ${liveSnapshot.coordinates.decFormatted} (${liveSnapshot.julianDate}).`,
      tags: [...selectedTags],
      bookmarked: bookmarkOnSave,
      createdAtIso: new Date().toISOString(),
      simulationTimeMs: currentTimeMs,
      simulationIso: liveSnapshot.simulationIso,
      julianDate: liveSnapshot.julianDate,
      targetId: liveSnapshot.targetId,
      targetName: liveSnapshot.targetName,
      category: liveSnapshot.category,
      coordinates: liveSnapshot.coordinates,
      telemetry: telemetryBlock,
    };

    setEntries((prev) => [newEntry, ...prev]);
    setTitleInput('');
    setNotesInput('');
    flashNotice('Research entry & telemetry recorded');

    if (user) {
      try {
        const { id: _localId, ...payload } = newEntry;
        await addDoc(collection(db, 'research_logs'), {
          ...payload,
          userId: user.uid,
        });
      } catch {
        // Keep saved in localStorage cleanly
      }
    }
  };

  const handleToggleBookmark = async (entryId: string) => {
    haptics.tap();
    let nextState = true;
    setEntries((prev) =>
      prev.map((item) => {
        if (item.id !== entryId) return item;
        nextState = !item.bookmarked;
        return { ...item, bookmarked: nextState };
      })
    );
    if (user && !entryId.startsWith('rlog_')) {
      try {
        await updateDoc(doc(db, 'research_logs', entryId), { bookmarked: nextState });
      } catch {
        // local state updated
      }
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    haptics.tap();
    setEntries((prev) => prev.filter((item) => item.id !== entryId));
    if (user && !entryId.startsWith('rlog_')) {
      try {
        await deleteDoc(doc(db, 'research_logs', entryId));
      } catch {
        // local deletion succeeded
      }
    }
  };

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterMode === 'bookmarked' && !entry.bookmarked) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.targetName.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q) ||
        entry.coordinates.raFormatted.toLowerCase().includes(q) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, filterMode, searchTerm]);

  const handleCopyMarkdown = async () => {
    const targetList = filteredEntries.length > 0 ? filteredEntries : entries;
    const md = buildResearchLogMarkdown(targetList);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      downloadMarkdownReport(targetList);
    }
  };

  if (isMinimized) {
    return (
      <div className="pointer-events-auto fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-signal/50 bg-surface/96 px-3 py-2 shadow-2xl font-mono text-xs text-fg">
        <NotebookPen className="w-4 h-4 text-signal shrink-0" />
        <span className="font-bold text-fg truncate max-w-[160px]">
          Research Log ({entries.length})
        </span>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="min-h-10 sm:min-h-8 px-2.5 rounded-lg bg-signal/20 hover:bg-signal/30 text-signal font-semibold flex items-center gap-1"
          title="Restore Research Log"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Expand</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center rounded-lg hover:bg-raised text-muted hover:text-fg"
          aria-label="Close Research Log"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 font-mono text-fg"
      role="dialog"
      aria-modal="true"
      aria-label="Observatory Research Log & Coordinate Bookmarks"
    >
      <div className="relative w-full max-w-4xl max-h-[94dvh] sm:max-h-[90vh] sm:rounded-xl rounded-t-xl border border-line bg-surface shadow-2xl flex flex-col overflow-hidden">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line bg-bg">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-signal/15 border border-signal/40 text-signal shrink-0">
              <NotebookPen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold tracking-wider text-flare uppercase truncate">
                OBSERVATORY RESEARCH LOG &amp; COORDINATE BOOKMARKS
              </h2>
              <p className="text-[10px] text-muted truncate">
                Bookmark J2000 RA/Dec coordinates, attach live telemetry &amp; export Markdown or PDF reports
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                downloadMarkdownReport(filteredEntries.length > 0 ? filteredEntries : entries);
                flashNotice('Exported consolidated Markdown (.md) report');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-raised text-fg text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
              title="Download all visible entries as consolidated Markdown report"
            >
              <Download className="w-3.5 h-3.5 text-signal" />
              <span>.MD</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                downloadPdfReport(filteredEntries.length > 0 ? filteredEntries : entries);
                flashNotice('Exported consolidated PDF report');
              }}
              className="min-h-10 sm:min-h-8 px-2.5 rounded-lg bg-flare hover:bg-flare/90 text-flare-ink text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              title="Download all visible entries as multi-page PDF report"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-raised text-muted hover:text-fg transition-colors"
              title="Minimize Research Log"
              aria-label="Minimize Research Log"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-raised text-muted hover:text-fg transition-colors"
              aria-label="Close Research Log"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* COMPOSER: BOOKMARK COORDINATE + ATTACH TELEMETRY */}
          <form
            onSubmit={handleSaveEntry}
            className="rounded-xl border border-line bg-bg/70 p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-signal uppercase tracking-wider flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5" />
                Capture Coordinate Bookmark &amp; Telemetry
              </span>
              <span className="text-[10px] text-muted tabular-nums">
                {liveSnapshot.simulationIso.replace('T', ' ').slice(0, 19)} UTC ({liveSnapshot.julianDate})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-[10px] text-muted uppercase mb-1">
                  Target Body / Coordinate Anchor
                </label>
                <select
                  value={targetPickId}
                  onChange={(e) => setTargetPickId(e.target.value)}
                  className="w-full min-h-10 px-2.5 rounded-lg border border-line bg-surface text-fg text-xs focus:outline-none focus:border-signal"
                >
                  {CELESTIAL_OBJECTS.map((obj) => (
                    <option key={obj.id} value={obj.id}>
                      {obj.name} ({obj.category.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-muted uppercase mb-1">
                  Entry Heading (Optional)
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder={`e.g. ${liveSnapshot.targetName} spectral lock`}
                  className="w-full min-h-10 px-2.5 rounded-lg border border-line bg-surface text-fg text-xs font-sans focus:outline-none focus:border-signal"
                />
              </div>
            </div>

            {/* Coordinate Readout + Optional Custom RA/Dec */}
            <div className="rounded-lg border border-line/70 bg-surface/80 p-2.5 space-y-2 text-[11px] tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    <span className="text-muted">RA: </span>
                    <span className="text-signal font-bold">{liveSnapshot.coordinates.raFormatted}</span>
                    <span className="text-muted ml-1">({liveSnapshot.coordinates.raDeg}°)</span>
                  </span>
                  <span>
                    <span className="text-muted">Dec: </span>
                    <span className="text-flare font-bold">{liveSnapshot.coordinates.decFormatted}</span>
                    <span className="text-muted ml-1">({liveSnapshot.coordinates.decDeg}°)</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUseCustomCoords((v) => !v)}
                  className="px-2 py-1 rounded border border-line bg-bg hover:bg-raised text-[10px] text-fg transition-colors"
                >
                  {useCustomCoords ? 'Use Live Target Coords' : 'Custom RA/Dec'}
                </button>
              </div>

              {useCustomCoords && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[9px] text-muted">RA (Degrees 0–360)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={customRaDeg}
                      onChange={(e) => setCustomRaDeg(e.target.value)}
                      className="w-full min-h-9 px-2 rounded border border-line bg-bg text-fg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-muted">Dec (Degrees -90 to +90)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={customDecDeg}
                      onChange={(e) => setCustomDecDeg(e.target.value)}
                      className="w-full min-h-9 px-2 rounded border border-line bg-bg text-fg text-xs"
                    />
                  </div>
                </div>
              )}

              {attachTelemetry && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-line/60 text-[10px]">
                  <div>
                    <span className="text-muted block">Distance</span>
                    <span className="text-fg font-semibold">{liveSnapshot.telemetry.distanceKm}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Light-Time</span>
                    <span className="text-signal font-semibold">{liveSnapshot.telemetry.lightTime}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Gimbal Attitude</span>
                    <span className="text-fg font-semibold">
                      P {liveSnapshot.telemetry.pitchDeg}° · Y {liveSnapshot.telemetry.yawDeg}°
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">3D Scene Vector</span>
                    <span className="text-muted">
                      [{liveSnapshot.coordinates.eclipticX}, {liveSnapshot.coordinates.eclipticY},{' '}
                      {liveSnapshot.coordinates.eclipticZ}]
                    </span>
                  </div>
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Write research observations, emission lines detected, orbital milestones, or follow-up hypotheses..."
              className="w-full p-2.5 rounded-lg border border-line bg-surface text-fg text-xs font-sans focus:outline-none focus:border-signal resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleTag(tag)}
                      className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                        active
                          ? 'border-signal/60 bg-signal/20 text-signal font-bold'
                          : 'border-line bg-surface text-muted hover:text-fg'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachTelemetry}
                    onChange={(e) => setAttachTelemetry(e.target.checked)}
                    className="accent-signal"
                  />
                  <span>Attach Telemetry</span>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bookmarkOnSave}
                    onChange={(e) => setBookmarkOnSave(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Star Bookmark</span>
                </label>
                <button
                  type="submit"
                  className="min-h-11 sm:min-h-9 px-4 rounded-lg bg-signal hover:bg-signal/90 text-signal-ink font-bold text-xs flex items-center gap-1.5 transition-colors shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Entry</span>
                </button>
              </div>
            </div>

            {statusNotice && (
              <div className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 text-[11px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{statusNotice}</span>
              </div>
            )}
          </form>

          {/* FILTER, SEARCH & EXPORT STRIP */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`min-h-10 sm:min-h-8 px-3 rounded-lg text-xs border transition-colors ${
                  filterMode === 'all'
                    ? 'border-signal bg-signal/15 text-signal font-bold'
                    : 'border-line bg-bg text-muted hover:text-fg'
                }`}
              >
                All Logs ({entries.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('bookmarked')}
                className={`min-h-10 sm:min-h-8 px-3 rounded-lg text-xs border flex items-center gap-1 transition-colors ${
                  filterMode === 'bookmarked'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 font-bold'
                    : 'border-line bg-bg text-muted hover:text-fg'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Bookmarked ({entries.filter((e) => e.bookmarked).length})</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-sm">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter target, RA, tag, notes..."
                  className="w-full min-h-10 sm:min-h-8 pl-8 pr-2.5 rounded-lg border border-line bg-bg text-xs text-fg focus:outline-none focus:border-signal"
                />
              </div>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="min-h-10 sm:min-h-8 px-2.5 rounded-lg border border-line bg-bg hover:bg-raised text-[11px] text-fg flex items-center gap-1 shrink-0"
                title="Copy Markdown report to clipboard"
              >
                {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-muted" />}
                <span className="hidden sm:inline">{copiedMd ? 'Copied' : 'Copy MD'}</span>
              </button>
            </div>
          </div>

          {/* LOGGED ENTRIES LIST */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-line/70 bg-bg/50 p-6 text-center text-xs text-muted space-y-1">
              <p className="font-semibold text-fg">No research entries match your filter yet.</p>
              <p>Capture any celestial coordinate and live telemetry snapshot above to start your simulation report.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-line bg-bg/75 p-3.5 space-y-2 hover:border-signal/40 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line/60 pb-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-fg">{entry.title}</h3>
                        <span className="px-1.5 py-0.5 rounded bg-raised border border-line text-[10px] text-signal">
                          {entry.targetName}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted mt-0.5 tabular-nums">
                        RA {entry.coordinates.raFormatted} · Dec {entry.coordinates.decFormatted} ·{' '}
                        {entry.simulationIso.slice(0, 19)}Z ({entry.julianDate})
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(entry.id)}
                        className={`min-h-9 min-w-9 px-2 rounded-lg border flex items-center justify-center transition-colors ${
                          entry.bookmarked
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                            : 'border-line bg-surface text-muted hover:text-fg'
                        }`}
                        title={entry.bookmarked ? 'Remove coordinate bookmark' : 'Star coordinate bookmark'}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          haptics.selectTarget();
                          onJumpToEntry(entry.targetId, entry.simulationTimeMs);
                          setIsMinimized(true);
                        }}
                        className="min-h-9 px-2.5 rounded-lg border border-signal/40 bg-signal/15 hover:bg-signal/25 text-signal text-[11px] font-semibold flex items-center gap-1 transition-colors"
                        title="Fly camera to logged target and restore logged simulation epoch"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Fly &amp; Epoch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="min-h-9 min-w-9 px-2 rounded-lg border border-line bg-surface hover:bg-danger/20 text-muted hover:text-danger transition-colors flex items-center justify-center"
                        title="Delete research log entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs font-sans text-fg/90 leading-relaxed whitespace-pre-wrap">
                    {entry.notes}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[10px] text-muted tabular-nums">
                    <div>
                      <span className="text-muted/70">Distance: </span>
                      <span className="text-fg">{entry.telemetry.distanceKm}</span>
                    </div>
                    <div>
                      <span className="text-muted/70">Light-Time: </span>
                      <span className="text-signal">{entry.telemetry.lightTime}</span>
                    </div>
                    <div>
                      <span className="text-muted/70">Attitude: </span>
                      <span className="text-fg">
                        P {entry.telemetry.pitchDeg}° / Y {entry.telemetry.yawDeg}° / R {entry.telemetry.rollDeg}°
                      </span>
                    </div>
                  </div>

                  {entry.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {entry.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded bg-surface border border-line/70 text-[9px] text-muted"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
