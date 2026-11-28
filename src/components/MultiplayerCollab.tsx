import React, { useState } from 'react';
import { Users, Wifi, Send, FileText, CheckCircle2, Copy } from 'lucide-react';
import { PeerObserver, ResearchLogEntry } from '../types';

export const MultiplayerCollab: React.FC = () => {
  const [roomCode] = useState<string>('DEMO-ROOM-01');
  const [peers] = useState<PeerObserver[]>([
    { id: '1', name: 'Demo observer 01', role: 'Principal Investigator', status: 'observing', latencyMs: 38, station: 'Local demo', avatarColor: '#38bdf8' },
    { id: '2', name: 'Demo observer 02', role: 'Instrument Engineer', status: 'active', latencyMs: 64, station: 'Local demo', avatarColor: '#e3a23b' },
    { id: '3', name: 'Demo observer 03', role: 'Data Scientist', status: 'active', latencyMs: 29, station: 'Local demo', avatarColor: '#2fdbc4' },
    { id: '4', name: 'Demo observer 04', role: 'Observatory Operator', status: 'idle', latencyMs: 110, station: 'Local demo', avatarColor: '#a78bfa' },
  ]);

  const [logs, setLogs] = useState<ResearchLogEntry[]>([
    { id: 'l1', timestamp: '03:15:20 UTC', author: 'Demo observer 01', category: 'Solar MHD', message: '[DEMO] Illustrative solar-flare analysis entry; not an observed or verified event.', verified: false },
    { id: 'l2', timestamp: '03:18:04 UTC', author: 'Demo observer 03', category: 'Spectroscopy', message: '[DEMO] Example spectral note; not a measured JWST observation.', verified: false },
    { id: 'l3', timestamp: '03:22:15 UTC', author: 'Demo observer 02', category: 'Telemetry', message: '[DEMO] Example instrument-status note; not spacecraft telemetry.', verified: false },
  ]);

  const [newLogMessage, setNewLogMessage] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopyRoom = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogMessage.trim()) return;

    setLogs((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        timestamp: new Date().toISOString().slice(11, 19) + ' UTC',
        author: 'Lead Investigator (You)',
        category: 'Spectroscopy',
        message: newLogMessage.trim(),
        verified: false,
      },
    ]);
    setNewLogMessage('');
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto font-mono text-fg">
      <div role="note" className="rounded border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">DEMO MODE — observer cards and starter logs are sample content stored only in this browser session. No real people, NASA/ESA/JAXA systems, remote collaboration, or verification service is connected.</div>
      <div className="bg-bg border border-line rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-flare flex items-center gap-2 uppercase tracking-wider">
            <Users className="w-4 h-4 text-signal" />
            <span>Collaboration Room — Demo Mode</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Local-only interface preview. No remote peers, external institutions, or shared network session are connected.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-surface border border-line px-3 py-1.5 rounded text-xs text-signal flex items-center gap-2">
            <Wifi className="w-3.5 h-3.5" />
            <span>Room: {roomCode}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyRoom}
            className="bg-raised hover:bg-raised/80 border border-line text-fg p-2 rounded transition-colors"
            title="Copy Room Code"
          >
            {copied ? <CheckCircle2 className="w-4 h-4 text-signal" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-bg border border-line rounded-lg p-4 space-y-3">
          <h3 className="font-bold text-xs uppercase tracking-wider text-fg flex items-center gap-2 border-b border-line pb-2">
            <Wifi className="w-3.5 h-3.5 text-signal" />
            <span>Sample Observers ({peers.length})</span>
          </h3>

          <div className="space-y-2">
            {peers.map((peer) => (
              <div key={peer.id} className="bg-surface border border-line/70 p-3 rounded flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: peer.avatarColor }}
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-fg truncate">{peer.name}</p>
                    <p className="text-[11px] text-muted truncate">{peer.role} · {peer.station}</p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] text-signal block">{peer.latencyMs}ms</span>
                  <span className="text-[10px] text-muted uppercase">{peer.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-bg border border-line rounded-lg p-4 flex flex-col justify-between space-y-3">
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-fg mb-3 flex items-center gap-2 border-b border-line pb-2">
              <FileText className="w-3.5 h-3.5 text-flare" />
              <span>Local Demo Log</span>
            </h3>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {logs.map((log) => (
                <div key={log.id} className="bg-surface border border-line/70 p-3 rounded space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-flare">{log.author}</span>
                    <div className="flex items-center gap-2 text-muted">
                      <span>{log.timestamp}</span>
                      <span className="text-amber-300 flex items-center gap-1">Sample · not verified</span>
                    </div>
                  </div>
                  <p className="text-xs text-fg">{log.message}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddLog} className="flex items-center gap-2 pt-2 border-t border-line">
            <input
              type="text"
              placeholder="Add a local demo note (not shared)..."
              value={newLogMessage}
              onChange={(e) => setNewLogMessage(e.target.value)}
              className="flex-1 bg-surface border border-line rounded px-3 py-2 text-xs text-fg focus:outline-none focus:border-signal"
            />
            <button
              type="submit"
              className="bg-signal text-signal-ink font-bold px-4 py-2 rounded text-xs flex items-center gap-1.5 hover:bg-signal/90 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Add Demo Note</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
