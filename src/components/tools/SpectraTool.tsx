import React, { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  filterEnvelopeAt,
  illustrativeFluxAt,
  JWST_FILTERS,
  SPECTRUM_MAX_UM,
  SPECTRUM_MIN_UM,
} from '../../services/spectra-model';

const RED_OPTIONS = ['F444W', 'F1500W', 'F356W'];
const GREEN_OPTIONS = ['F200W', 'F770W', 'F277W'];
const BLUE_OPTIONS = ['F150W', 'F1130W', 'F090W'];

type Channel = { name: string; color: string; fill: string };
type RealSpectrum = { productFilename: string; displayNotice: string; spectrum: { qualitySummary?: { flaggedRows: number; unflaggedRows: number; missingFlags: number; flagCounts: Record<string, number> }; wavelengthUnit: string | null; fluxUnit: string | null; points: Array<{ wavelength: number; flux: number; uncertainty: number | null; dataQuality: number | null }> } };
function wavelengthToMicrons(value: number, unit: string | null): number {
  const normalized = (unit || 'um').toLowerCase().replace(/[ _]/g, '');
  if (['angstrom', 'angstroms', 'å', 'a'].includes(normalized)) return value / 10000;
  if (['nm', 'nanometer', 'nanometers'].includes(normalized)) return value / 1000;
  if (['m', 'meter', 'meters'].includes(normalized)) return value * 1e6;
  if (normalized === 'mm') return value * 1000;
  return value;
}

export const SpectraTool: React.FC = () => {
  const [redFilter, setRedFilter] = useState<string>('F444W');
  const [greenFilter, setGreenFilter] = useState<string>('F200W');
  const [blueFilter, setBlueFilter] = useState<string>('F150W');
  const [gain, setGain] = useState<number>(1);
  const [obsid, setObsid] = useState('');
  const [productIndex, setProductIndex] = useState('0');
  const [realSpectrum, setRealSpectrum] = useState<RealSpectrum | null>(null);
  const [loadingSpectrum, setLoadingSpectrum] = useState(false);
  const [spectrumError, setSpectrumError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const channels: Channel[] = [
    { name: redFilter, color: '#f07883', fill: 'rgba(240,120,131,0.17)' },
    { name: greenFilter, color: '#46cdbb', fill: 'rgba(70,205,187,0.17)' },
    { name: blueFilter, color: '#79aaff', fill: 'rgba(121,170,255,0.17)' },
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const render = () => {
      const cssWidth = Math.max(320, canvas.clientWidth || 500);
      const cssHeight = Math.max(200, canvas.clientHeight || 280);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.fillStyle = '#07090e';
      context.fillRect(0, 0, cssWidth, cssHeight);

      const pad = { left: 48, right: 16, top: 24, bottom: 38 };
      const plotW = cssWidth - pad.left - pad.right;
      const plotH = cssHeight - pad.top - pad.bottom;
      const x = (wavelength: number) => pad.left + ((wavelength - SPECTRUM_MIN_UM) / (SPECTRUM_MAX_UM - SPECTRUM_MIN_UM)) * plotW;
      const y = (flux: number) => pad.top + (1 - flux) * plotH;

      context.font = '10px monospace';
      context.lineWidth = 1;
      context.strokeStyle = 'rgba(130,150,175,0.22)';
      context.fillStyle = '#93a0b4';
      for (let i = 0; i <= 4; i += 1) {
        const gy = pad.top + (i / 4) * plotH;
        context.beginPath();
        context.moveTo(pad.left, gy);
        context.lineTo(pad.left + plotW, gy);
        context.stroke();
        context.fillText((1 - i / 4).toFixed(2), 5, gy + 3);
      }

      [1, 2, 4.3, 7.7, 10, 15, 20].forEach((wavelength) => {
        const gx = x(wavelength);
        context.beginPath();
        context.moveTo(gx, pad.top);
        context.lineTo(gx, pad.top + plotH);
        context.stroke();
        context.fillText(String(wavelength), gx - 7, cssHeight - 17);
      });
      context.fillText('Wavelength (µm)', cssWidth / 2 - 38, cssHeight - 3);
      context.save();
      context.translate(12, pad.top + plotH / 2);
      context.rotate(-Math.PI / 2);
      context.fillText(realSpectrum ? 'Normalized observed flux' : 'Relative illustrative flux', -58, 0);
      context.restore();

      // Filter envelopes use each selected filter's nominal centre and approximate width.
      channels.forEach((channel) => {
        context.beginPath();
        for (let i = 0; i <= 180; i += 1) {
          const wavelength = SPECTRUM_MIN_UM + (i / 180) * (SPECTRUM_MAX_UM - SPECTRUM_MIN_UM);
          const px = x(wavelength);
          const py = y(filterEnvelopeAt(wavelength, channel.name) * 0.72);
          if (i === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        context.lineTo(x(SPECTRUM_MAX_UM), y(0));
        context.lineTo(x(SPECTRUM_MIN_UM), y(0));
        context.closePath();
        context.fillStyle = channel.fill;
        context.fill();
        context.strokeStyle = channel.color;
        context.lineWidth = 1;
        context.stroke();
      });

      if (realSpectrum) {
        const points = realSpectrum.spectrum.points.map((point) => ({
          wavelength: wavelengthToMicrons(point.wavelength, realSpectrum.spectrum.wavelengthUnit),
          flux: point.flux,
        })).filter((point) => Number.isFinite(point.wavelength) && Number.isFinite(point.flux) &&
          point.wavelength >= SPECTRUM_MIN_UM && point.wavelength <= SPECTRUM_MAX_UM)
          .sort((a, b) => a.wavelength - b.wavelength);
        if (points.length > 1) {
          let minFlux = Number.POSITIVE_INFINITY;
          let maxFlux = Number.NEGATIVE_INFINITY;
          for (const point of points) { minFlux = Math.min(minFlux, point.flux); maxFlux = Math.max(maxFlux, point.flux); }
          const span = maxFlux - minFlux || 1;
          context.beginPath();
          points.forEach((point, index) => {
            const px = x(point.wavelength);
            const py = y((point.flux - minFlux) / span);
            if (index === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          });
          context.strokeStyle = '#e3a23b';
          context.lineWidth = 1.8;
          context.stroke();
        }
      } else {
        // This continuum is intentionally illustrative, not an observed JWST spectrum.
        context.beginPath();
        for (let i = 0; i <= 360; i += 1) {
          const wavelength = SPECTRUM_MIN_UM + (i / 360) * (SPECTRUM_MAX_UM - SPECTRUM_MIN_UM);
          const px = x(wavelength);
          const py = y(illustrativeFluxAt(wavelength, gain));
          if (i === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        context.strokeStyle = '#e3a23b';
        context.lineWidth = 2;
        context.stroke();
      }

      [
        { wavelength: 1.4, label: 'H₂O · 1.4 µm' },
        { wavelength: 4.3, label: 'CO₂ · 4.3 µm' },
        { wavelength: 15, label: 'CO₂ · 15 µm' },
      ].forEach((line) => {
        const px = x(line.wavelength);
        context.setLineDash([3, 4]);
        context.strokeStyle = 'rgba(235,190,110,0.55)';
        context.beginPath();
        context.moveTo(px, pad.top);
        context.lineTo(px, pad.top + plotH);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = '#e8c58c';
        context.fillText(line.label, Math.min(px + 4, cssWidth - 84), pad.top + 12);
      });
    };

    render();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(render) : null;
    observer?.observe(canvas);
    window.addEventListener('resize', render);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', render);
    };
  }, [redFilter, greenFilter, blueFilter, gain, realSpectrum]);

  const loadRealSpectrum = async () => {
    if (!/^\d{1,15}$/.test(obsid.trim()) || !/^\d{1,2}$/.test(productIndex.trim())) {
      setSpectrumError('Enter a numeric MAST observation ID and product index.');
      return;
    }
    setLoadingSpectrum(true);
    setSpectrumError(null);
    try {
      const response = await fetch('/api/observations/' + obsid.trim() + '/products/' + productIndex.trim() + '/fits-spectrum-preview');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load the public MAST spectrum.');
      if (!payload?.spectrum?.points || !Array.isArray(payload.spectrum.points)) throw new Error('MAST returned an invalid spectrum payload.');
      setRealSpectrum(payload as RealSpectrum);
    } catch (error) {
      setSpectrumError(error instanceof Error ? error.message : 'Unable to load the public MAST spectrum.');
      setRealSpectrum(null);
    } finally {
      setLoadingSpectrum(false);
    }
  };

  const renderFilterGroup = (
    title: string,
    options: string[],
    selected: string,
    onSelect: (value: string) => void,
    colorClass: string,
  ) => (
    <div className="space-y-2 rounded border border-line bg-surface p-3">
      <span className={`block font-mono text-xs font-semibold tracking-widest ${colorClass}`}>{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={selected === filter}
            onClick={() => onSelect(filter)}
            className={`min-h-9 rounded px-2.5 font-mono text-xs transition-colors ${selected === filter ? 'bg-raised text-fg ring-1 ring-current' : 'border border-line bg-bg text-muted hover:text-fg'}`}
          >
            {filter}
          </button>
        ))}
      </div>
      <p className="text-[10px] text-muted">
        {JWST_FILTERS[selected].instrument} · centre {JWST_FILTERS[selected].centerUm.toFixed(2)} µm · approximate band width {JWST_FILTERS[selected].widthUm.toFixed(2)} µm
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-fg">
          <Eye className="h-5 w-5 text-flare" />
          Multi-band spectroscopy explorer
        </h2>
        <p className="mt-1 text-sm text-muted">
          Explore JWST filter locations, or load a real public JWST X1D spectrum directly from MAST.
        </p>
      </div>

      <div className="rounded border border-line bg-surface p-3 space-y-2">
        <p className="font-mono text-xs font-semibold tracking-widest text-fg">LOAD REAL PUBLIC MAST SPECTRUM</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_120px_auto]">
          <input aria-label="MAST observation ID" inputMode="numeric" value={obsid} onChange={(event) => setObsid(event.target.value)} placeholder="MAST observation ID" className="min-h-10 rounded border border-line bg-bg px-3 font-mono text-sm" />
          <input aria-label="MAST product index" inputMode="numeric" value={productIndex} onChange={(event) => setProductIndex(event.target.value)} placeholder="Product index" className="min-h-10 rounded border border-line bg-bg px-3 font-mono text-sm" />
          <button type="button" disabled={loadingSpectrum} onClick={loadRealSpectrum} className="min-h-10 rounded bg-flare px-3 text-sm font-semibold text-flare-ink disabled:opacity-50">{loadingSpectrum ? 'Loading…' : 'Load X1D spectrum'}</button>
        </div>
        {spectrumError && <p role="alert" className="text-xs text-red-300">{spectrumError}</p>}
        {realSpectrum && <div className="space-y-1"><div className="flex flex-wrap items-center justify-between gap-2 text-xs text-signal"><span>{realSpectrum.productFilename} · {realSpectrum.spectrum.points.length.toLocaleString()} samples</span><button type="button" onClick={() => setRealSpectrum(null)} className="underline">Clear real spectrum</button></div>{realSpectrum.spectrum.qualitySummary && <p className="text-[11px] text-muted">DQ summary: {realSpectrum.spectrum.qualitySummary.flaggedRows.toLocaleString()} non-zero flag rows · {realSpectrum.spectrum.qualitySummary.unflaggedRows.toLocaleString()} zero-flag rows · {realSpectrum.spectrum.qualitySummary.missingFlags.toLocaleString()} missing flags. Flag values are reported, not interpreted or masked.</p>}</div>}
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded border border-line bg-black sm:h-72">
        <canvas ref={canvasRef} className="block h-full w-full" aria-label={realSpectrum ? "Real public JWST X1D spectrum with approximate filter bandpasses" : "Illustrative infrared spectrum and approximate JWST filter bandpasses"} role="img" />
      </div>

      <div className="rounded border border-amber-500/30 bg-amber-950/20 p-3 text-xs leading-relaxed text-amber-100">
        {realSpectrum ? <><strong>Public archive spectrum.</strong> {realSpectrum.displayNotice} Flux is min/max normalized for display; original values and units are retained in the API response. {realSpectrum.spectrum.fluxUnit || 'Flux unit not supplied'}.</> : <><strong>Teaching simulation — not observational data.</strong> The continuum and H₂O/CO₂ absorption profiles are schematic. Filter centres and widths are approximate; this chart does not use measured MAST spectra, calibrated throughput curves, or infer atmospheric composition.</>}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {renderFilterGroup('RED CHANNEL', RED_OPTIONS, redFilter, setRedFilter, 'text-danger')}
        {renderFilterGroup('GREEN CHANNEL', GREEN_OPTIONS, greenFilter, setGreenFilter, 'text-signal')}
        {renderFilterGroup('BLUE CHANNEL', BLUE_OPTIONS, blueFilter, setBlueFilter, 'text-[#79aaff]')}
      </div>

      <div className="space-y-1">
        <div className="flex justify-between font-mono text-xs">
          <label htmlFor="spectra-contrast" className="text-muted">Illustrative absorption contrast</label>
          <span className="font-semibold text-flare">{gain.toFixed(2)}×</span>
        </div>
        <input
          id="spectra-contrast"
          type="range"
          min="0"
          max="2"
          step="0.05"
          value={gain}
          onChange={(event) => setGain(Number(event.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded bg-raised accent-flare"
        />
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-line pt-2">
        {[redFilter, greenFilter, blueFilter].map((filter, index) => (
          <div key={index} className="min-w-0 rounded border border-line bg-surface p-2">
            <p className="font-mono text-[10px] text-muted">{['RED', 'GREEN', 'BLUE'][index]} FILTER</p>
            <p className="truncate font-mono text-sm font-semibold text-fg">{filter}</p>
            <p className="text-[10px] text-muted">{JWST_FILTERS[filter].centerUm.toFixed(2)} µm</p>
          </div>
        ))}
      </div>
    </div>
  );
};
