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

export const SpectraTool: React.FC = () => {
  const [redFilter, setRedFilter] = useState<string>('F444W');
  const [greenFilter, setGreenFilter] = useState<string>('F200W');
  const [blueFilter, setBlueFilter] = useState<string>('F150W');
  const [gain, setGain] = useState<number>(1);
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
      context.fillText('Relative illustrative flux', -58, 0);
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
  }, [redFilter, greenFilter, blueFilter, gain]);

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
          Explore approximate JWST filter locations and a schematic infrared continuum with illustrative absorption features.
        </p>
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded border border-line bg-black sm:h-72">
        <canvas ref={canvasRef} className="block h-full w-full" aria-label="Illustrative infrared spectrum and approximate JWST filter bandpasses" role="img" />
      </div>

      <div className="rounded border border-amber-500/30 bg-amber-950/20 p-3 text-xs leading-relaxed text-amber-100">
        <strong>Teaching simulation — not observational data.</strong> The continuum and H₂O/CO₂ absorption profiles are schematic. Filter centres and widths are approximate; this chart does not use measured MAST spectra, calibrated throughput curves, or infer atmospheric composition.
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
