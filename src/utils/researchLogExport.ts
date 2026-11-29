import { CELESTIAL_MAP } from '../data/celestialCatalog';
import { getFullTravelMetrics } from './distanceCalculator';
import {
  computeCelestialPosition,
  computeSolarGalacticState,
  DEEP_SKY_COORDS,
  eclipticToEquatorial,
  toJulianDate,
} from './orbitalMath';

export interface ResearchLogEntry {
  id: string;
  userId?: string;
  title: string;
  notes: string;
  tags: string[];
  bookmarked: boolean;
  createdAtIso: string;
  simulationTimeMs: number;
  simulationIso: string;
  julianDate: string;
  targetId: string;
  targetName: string;
  category: string;
  coordinates: {
    raDeg: number;
    decDeg: number;
    raFormatted: string;
    decFormatted: string;
    eclipticX: number;
    eclipticY: number;
    eclipticZ: number;
    frameLabel: string;
  };
  telemetry: {
    distanceKm: string;
    distanceMiles: string;
    lightTime: string;
    referenceFrame: string;
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
    solarGalacticArm: string;
    wavelengthUm?: number;
    spectralBand?: string;
  };
}

const STORAGE_KEY = 'aetheros_research_log_v1';

export function formatRightAscension(raDeg: number): string {
  const norm = ((raDeg % 360) + 360) % 360;
  const totalHours = norm / 15;
  const h = Math.floor(totalHours);
  const remMin = (totalHours - h) * 60;
  const m = Math.floor(remMin);
  const s = (remMin - m) * 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${s.toFixed(1).padStart(4, '0')}s`;
}

export function formatDeclination(decDeg: number): string {
  const sign = decDeg >= 0 ? '+' : '-';
  const abs = Math.min(90, Math.abs(decDeg));
  const d = Math.floor(abs);
  const remMin = (abs - d) * 60;
  const m = Math.floor(remMin);
  const s = Math.round((remMin - m) * 60);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}' ${String(s % 60).padStart(2, '0')}"`;
}

export function computeTargetCoordinatesAndTelemetry(
  targetId: string,
  timeMs: number,
  attitude?: { pitchDeg: number; yawDeg: number; rollDeg: number },
  optical?: { wavelengthUm?: number; spectralBand?: string }
): Pick<ResearchLogEntry, 'targetId' | 'targetName' | 'category' | 'coordinates' | 'telemetry' | 'julianDate' | 'simulationIso'> {
  const spec = CELESTIAL_MAP.get(targetId);
  const targetName = spec?.name || targetId.toUpperCase();
  const category = spec?.category || 'celestial';
  const metrics = getFullTravelMetrics(targetId, timeMs);
  const galactic = computeSolarGalacticState(timeMs);

  // Scene coordinates (Y up, Z = -eclipticY_equat)
  const sceneVec = { x: 0, y: 0, z: 0 };
  computeCelestialPosition(targetId, timeMs, sceneVec);

  // Check if target has exact J2000 RA/Dec catalog coordinates
  const deep = DEEP_SKY_COORDS[targetId];
  let raDeg = 0;
  let decDeg = 0;
  let frameLabel = 'J2000 Equatorial (ICRS)';

  if (deep) {
    raDeg = deep.ra;
    decDeg = deep.dec;
  } else {
    // Convert scene coords back to heliocentric vector (x_ec = x, y_ec = -z, z_ec = y)
    // For planets/probes viewed from Sun/Earth, derive ecliptic->equatorial direction
    const earthVec = { x: 0, y: 0, z: 0 };
    computeCelestialPosition('earth', timeMs, earthVec);
    const dx = targetId === 'earth' ? -earthVec.x : sceneVec.x - earthVec.x;
    const dy = targetId === 'earth' ? -earthVec.y : sceneVec.y - earthVec.y;
    const dz = targetId === 'earth' ? -earthVec.z : sceneVec.z - earthVec.z;
    // Map Three.js scene frame (x, y, z) -> standard right-handed ecliptic/equatorial vector (x, -z, y)
    const eqVec = { x: 0, y: 0, z: 0 };
    eclipticToEquatorial({ x: dx, y: -dz, z: dy }, eqVec);
    const r = Math.hypot(eqVec.x, eqVec.y, eqVec.z) || 1;
    raDeg = ((Math.atan2(eqVec.y, eqVec.x) * 180) / Math.PI + 360) % 360;
    decDeg = (Math.asin(Math.max(-1, Math.min(1, eqVec.z / r))) * 180) / Math.PI;
    frameLabel = 'Geocentric Apparent J2000';
  }

  const pitchDeg = attitude?.pitchDeg ?? Number((Math.sin(timeMs / 10000) * 24.5).toFixed(2));
  const yawDeg = attitude?.yawDeg ?? Number((((timeMs / 86400) % 360 + 360) % 360).toFixed(2));
  const rollDeg = attitude?.rollDeg ?? Number((Math.cos(timeMs / 12000) * 12.8).toFixed(2));

  return {
    targetId,
    targetName,
    category,
    simulationIso: new Date(timeMs).toISOString(),
    julianDate: `JD ${toJulianDate(timeMs).toFixed(5)}`,
    coordinates: {
      raDeg: Number(raDeg.toFixed(4)),
      decDeg: Number(decDeg.toFixed(4)),
      raFormatted: formatRightAscension(raDeg),
      decFormatted: formatDeclination(decDeg),
      eclipticX: Number(sceneVec.x.toFixed(3)),
      eclipticY: Number(sceneVec.y.toFixed(3)),
      eclipticZ: Number(sceneVec.z.toFixed(3)),
      frameLabel,
    },
    telemetry: {
      distanceKm: metrics.kmFormatted,
      distanceMiles: metrics.milesFormatted,
      lightTime: metrics.lightTimeFormatted,
      referenceFrame: metrics.referenceFrame,
      pitchDeg: Number(pitchDeg.toFixed(2)),
      yawDeg: Number(yawDeg.toFixed(2)),
      rollDeg: Number(rollDeg.toFixed(2)),
      solarGalacticArm: galactic.spiralArm,
      wavelengthUm: optical?.wavelengthUm,
      spectralBand: optical?.spectralBand,
    },
  };
}

export function loadLocalResearchLogs(): ResearchLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalResearchLogs(entries: ResearchLogEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

export function buildResearchLogMarkdown(entries: ResearchLogEntry[]): string {
  const nowStr = new Date().toISOString();
  const lines: string[] = [
    '# AetherOS: JWST — Observatory Research Log Report',
    '',
    `- **Generated (UTC):** ${nowStr}`,
    `- **Total Recorded Observations:** ${entries.length}`,
    `- **Bookmarked Coordinates:** ${entries.filter((e) => e.bookmarked).length}`,
    '',
    '---',
    '',
    '## Coordinate Index',
    '',
    '| # | Target | RA (J2000) | Dec (J2000) | Epoch (UTC) | Light-Time / Distance |',
    '|---|--------|-----------|-------------|-------------|-----------------------|',
  ];

  entries.forEach((entry, idx) => {
    lines.push(
      `| ${idx + 1}${entry.bookmarked ? ' ★' : ''} | ${entry.targetName} (\`${entry.targetId}\`) | ${entry.coordinates.raFormatted} | ${entry.coordinates.decFormatted} | ${entry.simulationIso.slice(0, 19)}Z | ${entry.telemetry.distanceKm} (${entry.telemetry.lightTime}) |`
    );
  });

  lines.push('', '---', '', '## Detailed Observation & Telemetry Entries', '');

  entries.forEach((entry, idx) => {
    lines.push(`### ${idx + 1}. ${entry.title || entry.targetName}${entry.bookmarked ? ' [BOOKMARKED]' : ''}`);
    lines.push('');
    lines.push(`- **Target:** ${entry.targetName} (\`${entry.targetId}\`, category: \`${entry.category}\`)`);
    lines.push(`- **Simulation Epoch:** ${entry.simulationIso} (${entry.julianDate})`);
    lines.push(`- **Recorded At:** ${entry.createdAtIso}`);
    lines.push(
      `- **Sky Coordinates (${entry.coordinates.frameLabel}):** RA \`${entry.coordinates.raFormatted}\` (${entry.coordinates.raDeg}°) · Dec \`${entry.coordinates.decFormatted}\` (${entry.coordinates.decDeg}°)`
    );
    lines.push(
      `- **3D Simulation Vector (Scene Units):** [${entry.coordinates.eclipticX}, ${entry.coordinates.eclipticY}, ${entry.coordinates.eclipticZ}]`
    );
    lines.push(
      `- **Distance & Light-Time:** ${entry.telemetry.distanceKm} / ${entry.telemetry.distanceMiles} · ${entry.telemetry.lightTime} (${entry.telemetry.referenceFrame})`
    );
    lines.push(
      `- **JWST Attitude Gimbal:** Pitch ${entry.telemetry.pitchDeg >= 0 ? '+' : ''}${entry.telemetry.pitchDeg}° · Yaw ${entry.telemetry.yawDeg}° · Roll ${entry.telemetry.rollDeg >= 0 ? '+' : ''}${entry.telemetry.rollDeg}°`
    );
    if (entry.telemetry.wavelengthUm) {
      lines.push(
        `- **Optical Channel:** λ = ${entry.telemetry.wavelengthUm.toFixed(2)} µm (${entry.telemetry.spectralBand || 'NIRCam/MIRI'})`
      );
    }
    if (entry.tags.length > 0) {
      lines.push(`- **Tags:** ${entry.tags.map((t) => `\`${t}\``).join(', ')}`);
    }
    lines.push('');
    lines.push('**Research Notes:**');
    lines.push('');
    lines.push(`> ${entry.notes.replace(/\n/g, '\n> ')}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  });

  return lines.join('\n');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadMarkdownReport(entries: ResearchLogEntry[]): void {
  const md = buildResearchLogMarkdown(entries);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `aetheros-research-log-${stamp}.md`);
}

/**
 * Sanitizes Unicode punctuation/symbols to clean PDF WinAnsi ASCII text
 * so zero-dependency PDF 1.4 Type1 Helvetica/Courier fonts render reliably.
 */
function toPdfSafeText(input: string): string {
  return input
    .replace(/[°º]/g, ' deg')
    .replace(/µ/g, 'u')
    .replace(/λ/g, 'lambda')
    .replace(/★/g, '*')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.replace(/\r/g, '').split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!w) continue;
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w.length > maxChars ? w.slice(0, maxChars) : w;
    } else {
      current = current ? `${current} ${w}` : w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

interface PdfLine {
  text: string;
  font: 'F1' | 'F2' | 'F3'; // F1=Helvetica, F2=Helvetica-Bold, F3=Courier
  size: number;
  spaceAfter: number;
  divider?: boolean;
}

/**
 * Pure TypeScript standards-compliant multi-page PDF 1.4 generator.
 * Works inside sandboxed iFrames without window.open or external libraries.
 */
export function buildResearchLogPdfBlob(entries: ResearchLogEntry[]): Blob {
  const pdfLines: PdfLine[] = [];
  const generatedUtc = new Date().toISOString();

  pdfLines.push({
    text: 'AETHEROS: JWST - OBSERVATORY RESEARCH LOG REPORT',
    font: 'F2',
    size: 15,
    spaceAfter: 6,
  });
  pdfLines.push({
    text: `Generated (UTC): ${generatedUtc}  |  Entries: ${entries.length}  |  Bookmarks: ${entries.filter((e) => e.bookmarked).length}`,
    font: 'F3',
    size: 9,
    spaceAfter: 10,
    divider: true,
  });

  if (entries.length === 0) {
    pdfLines.push({
      text: 'No research log entries recorded at export time.',
      font: 'F1',
      size: 11,
      spaceAfter: 8,
    });
  } else {
    entries.forEach((entry, index) => {
      const star = entry.bookmarked ? ' [BOOKMARK]' : '';
      pdfLines.push({
        text: `${index + 1}. ${entry.title || entry.targetName}${star}`,
        font: 'F2',
        size: 12,
        spaceAfter: 4,
      });
      pdfLines.push({
        text: `Target: ${entry.targetName} (${entry.targetId} / ${entry.category})   Epoch: ${entry.simulationIso} (${entry.julianDate})`,
        font: 'F3',
        size: 8.5,
        spaceAfter: 3,
      });
      pdfLines.push({
        text: `Coordinates: RA ${entry.coordinates.raFormatted} (${entry.coordinates.raDeg} deg) | Dec ${entry.coordinates.decFormatted} (${entry.coordinates.decDeg} deg)`,
        font: 'F3',
        size: 8.5,
        spaceAfter: 3,
      });
      pdfLines.push({
        text: `3D Scene Vector: [${entry.coordinates.eclipticX}, ${entry.coordinates.eclipticY}, ${entry.coordinates.eclipticZ}] | Frame: ${entry.coordinates.frameLabel}`,
        font: 'F3',
        size: 8.5,
        spaceAfter: 3,
      });
      pdfLines.push({
        text: `Distance: ${entry.telemetry.distanceKm} (${entry.telemetry.distanceMiles}) | Light-Time: ${entry.telemetry.lightTime}`,
        font: 'F3',
        size: 8.5,
        spaceAfter: 3,
      });
      pdfLines.push({
        text: `Attitude Gimbal: Pitch ${entry.telemetry.pitchDeg >= 0 ? '+' : ''}${entry.telemetry.pitchDeg} deg | Yaw ${entry.telemetry.yawDeg} deg | Roll ${entry.telemetry.rollDeg >= 0 ? '+' : ''}${entry.telemetry.rollDeg} deg`,
        font: 'F3',
        size: 8.5,
        spaceAfter: 3,
      });
      if (entry.telemetry.wavelengthUm) {
        pdfLines.push({
          text: `Optical Filter Band: ${entry.telemetry.wavelengthUm.toFixed(2)} um (${entry.telemetry.spectralBand || 'Infrared'})`,
          font: 'F3',
          size: 8.5,
          spaceAfter: 3,
        });
      }
      if (entry.tags.length > 0) {
        pdfLines.push({
          text: `Tags: ${entry.tags.join(', ')}`,
          font: 'F1',
          size: 8.5,
          spaceAfter: 4,
        });
      }

      const wrappedNotes = wrapText(`Notes: ${entry.notes}`, 88);
      wrappedNotes.forEach((wl, wIdx) => {
        pdfLines.push({
          text: wl,
          font: 'F1',
          size: 10,
          spaceAfter: wIdx === wrappedNotes.length - 1 ? 8 : 3,
          divider: wIdx === wrappedNotes.length - 1,
        });
      });
    });
  }

  // Paginate onto US Letter (612 x 792 pt), margins 46pt left/right, 52pt top/bottom
  const pageWidth = 612;
  const pageHeight = 792;
  const leftMargin = 46;
  const startY = pageHeight - 54;
  const minY = 56;

  const pages: string[][] = [[]];
  let cursorY = startY;

  for (const line of pdfLines) {
    const lineH = line.size + line.spaceAfter;
    if (cursorY - lineH < minY) {
      pages.push([]);
      cursorY = startY;
    }
    const pageCmds = pages[pages.length - 1];
    pageCmds.push(
      `BT /${line.font} ${line.size} Tf 1 0 0 1 ${leftMargin} ${cursorY.toFixed(1)} Tm (${toPdfSafeText(line.text)}) Tj ET`
    );
    cursorY -= line.size + 3;
    if (line.divider) {
      pageCmds.push(`0.75 w 0.78 0.82 0.88 RG ${leftMargin} ${cursorY.toFixed(1)} m ${pageWidth - leftMargin} ${cursorY.toFixed(1)} l S 0 0 0 RG`);
      cursorY -= line.spaceAfter;
    } else {
      cursorY -= Math.max(0, line.spaceAfter - 3);
    }
  }

  // Assemble PDF object graph
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier
  // Then per page i: content stream object (6 + 2*i), page object (7 + 2*i)
  const totalPages = pages.length;
  const pageObjIds: number[] = [];
  const objects: string[] = [];

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n';
  objects[5] = '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n';

  pages.forEach((cmds, idx) => {
    const contentId = 6 + idx * 2;
    const pageId = 7 + idx * 2;
    pageObjIds.push(pageId);

    const footerCmd = `BT /F3 8 Tf 1 0 0 1 ${leftMargin} 30 Tm (AetherOS: JWST Observatory Simulation Record  |  Page ${idx + 1} of ${totalPages}) Tj ET`;
    const streamStr = [...cmds, footerCmd].join('\n');

    objects[contentId] = `${contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
    objects[pageId] = `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`;
  });

  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  const maxObjId = 5 + totalPages * 2;
  for (let id = 1; id <= maxObjId; id++) {
    offsets[id] = pdf.length;
    pdf += objects[id];
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id <= maxObjId; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadPdfReport(entries: ResearchLogEntry[]): void {
  const blob = buildResearchLogPdfBlob(entries);
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `aetheros-research-log-${stamp}.pdf`);
}
