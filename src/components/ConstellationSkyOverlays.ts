import * as THREE from 'three';
import { raDecToScene } from '../utils/orbitalMath';

export interface MythConstellationDef {
  id: string;
  latinName: string;
  englishTitle: string;
  raMin: number;
  raMax: number;
  decMin: number;
  decMax: number;
  accentColor: string;
  /** Primary star coordinates [RA deg, Dec deg, optional label] */
  stars: Array<[number, number, string?]>;
  /** Index pairs into `stars` for complete historical star-chart line art */
  edges: Array<[number, number]>;
}

export const MYTH_CONSTELLATIONS: MythConstellationDef[] = [
  {
    id: 'orion',
    latinName: 'ORION',
    englishTitle: 'The Hunter',
    raMin: 71,
    raMax: 95,
    decMin: -13,
    decMax: 22,
    accentColor: '#38bdf8',
    stars: [
      [88.79, 7.41, 'Betelgeuse'],   // 0
      [81.28, 6.35, 'Bellatrix'],    // 1
      [83.78, 9.93, 'Meissa'],       // 2
      [85.19, -1.94, 'Alnitak'],     // 3
      [84.05, -1.20, 'Alnilam'],     // 4
      [83.00, -0.30, 'Mintaka'],     // 5
      [86.94, -9.67, 'Saiph'],       // 6
      [78.63, -8.20, 'Rigel'],       // 7
      [83.82, -5.39, 'M42'],         // 8
      [83.85, -5.91],                // 9 Hatysa
      [91.18, 14.77],                // 10 Nu Ori (Club arm)
      [92.98, 14.21],                // 11 Xi Ori
      [88.59, 20.28],                // 12 Chi1 Ori (Club top)
      [72.46, 6.96],                 // 13 Pi3 Ori (Shield/Bow)
      [73.56, 8.90],                 // 14 Pi2
      [74.09, 5.60],                 // 15 Pi4
      [75.20, 2.44],                 // 16 Pi5
      [76.40, 1.71],                 // 17 Pi6
    ],
    edges: [
      [0, 2], [2, 1], [0, 1],        // Shoulders & head
      [0, 3], [1, 5],                // Torso
      [3, 4], [4, 5],                // Orion's Belt
      [3, 6], [5, 7], [6, 7],        // Lower robe & legs
      [4, 8], [8, 9],                // Sword & M42
      [0, 10], [10, 11], [11, 12],   // Raised club
      [1, 13], [14, 13], [13, 15], [15, 16], [16, 17], // Lion-pelt shield / bow
    ],
  },
  {
    id: 'ursamajor',
    latinName: 'URSA MAJOR',
    englishTitle: 'Great Bear',
    raMin: 124,
    raMax: 210,
    decMin: 31,
    decMax: 66,
    accentColor: '#fbbf24',
    stars: [
      [165.93, 61.75, 'Dubhe'],      // 0
      [165.46, 56.38, 'Merak'],      // 1
      [178.46, 53.69, 'Phecda'],     // 2
      [183.86, 57.03, 'Megrez'],     // 3
      [193.51, 55.96, 'Alioth'],     // 4
      [200.98, 54.92, 'Mizar'],      // 5
      [206.89, 49.31, 'Alkaid'],     // 6
      [147.75, 59.04],               // 7 Upsilon (Chest)
      [127.57, 60.72, 'Muscida'],    // 8 Snout
      [134.80, 48.04, 'Talitha'],    // 9 Front paw
      [154.27, 42.91],               // 10 Tania Borealis
      [155.58, 41.50],               // 11 Tania Australis
      [170.25, 33.09],               // 12 Alula Australis
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0], // Dipper Bowl
      [3, 4], [4, 5], [5, 6],         // Dipper Handle / Bear Tail
      [0, 7], [7, 8],                 // Neck & Snout
      [7, 9], [1, 10], [10, 11], [2, 12], // Front & Hind legs
    ],
  },
  {
    id: 'cassiopeia',
    latinName: 'CASSIOPEIA',
    englishTitle: 'Enthroned Queen',
    raMin: -2,
    raMax: 32,
    decMin: 53,
    decMax: 67,
    accentColor: '#c084fc',
    stars: [
      [2.29, 59.15, 'Caph'],         // 0 (note: wrapped smoothly)
      [10.13, 56.54, 'Schedar'],     // 1
      [14.18, 60.72, 'Navi'],        // 2
      [21.45, 60.24, 'Ruchbah'],     // 3
      [28.60, 63.67, 'Segin'],       // 4
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 4],
    ],
  },
  {
    id: 'cygnus',
    latinName: 'CYGNUS',
    englishTitle: 'The Swan',
    raMin: 289,
    raMax: 321,
    decMin: 26,
    decMax: 52,
    accentColor: '#67e8f9',
    stars: [
      [310.36, 45.28, 'Deneb'],      // 0 Tail
      [305.56, 40.26, 'Sadr'],       // 1 Heart
      [292.68, 27.96, 'Albireo'],    // 2 Beak
      [311.55, 33.97, 'Gienah'],     // 3 East wing
      [318.23, 30.23],               // 4 Wingtip E
      [296.24, 45.13, 'Delta Cyg'],  // 5 West wing
      [290.15, 50.22],               // 6 Wingtip W
    ],
    edges: [
      [0, 1], [1, 2],                // Body & long neck
      [3, 1], [1, 5],                // Crossbar
      [3, 4], [5, 6],                // Swept wingtips
    ],
  },
  {
    id: 'taurus',
    latinName: 'TAURUS',
    englishTitle: 'Celestial Bull',
    raMin: 53,
    raMax: 88,
    decMin: 11,
    decMax: 31,
    accentColor: '#fb923c',
    stars: [
      [68.98, 16.51, 'Aldebaran'],   // 0
      [67.15, 15.96],                // 1 Theta Tau
      [64.95, 15.63],                // 2 Gamma Tau (Nose of V)
      [65.73, 17.54],                // 3 Delta Tau
      [67.17, 19.18, 'Ain'],         // 4
      [81.57, 28.61, 'Elnath'],      // 5 North Horn
      [84.41, 21.14, 'Tianguan'],    // 6 South Horn
      [56.87, 24.11, 'Pleiades'],    // 7 Shoulder cluster
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 4], // Hyades V-face
      [4, 5], [0, 6],                 // Great curved horns
      [2, 7],                         // Shoulder neck link to Pleiades
    ],
  },
  {
    id: 'scorpius',
    latinName: 'SCORPIUS',
    englishTitle: 'The Scorpion',
    raMin: 237,
    raMax: 269,
    decMin: -45,
    decMax: -17,
    accentColor: '#f87171',
    stars: [
      [247.35, -26.43, 'Antares'],   // 0 Heart
      [241.36, -19.81, 'Graffias'],  // 1 Upper claw
      [240.08, -22.62, 'Dschubba'],  // 2 Middle brow
      [239.71, -26.11, 'Pi Sco'],    // 3 Lower claw
      [248.97, -28.22],              // 4 Tau Sco
      [252.54, -34.29, 'Epsilon'],   // 5 Spine
      [253.08, -38.05],              // 6 Zeta Sco
      [258.04, -43.24],              // 7 Eta Sco
      [264.33, -43.00, 'Sargas'],    // 8 Tail bend
      [263.40, -37.10, 'Shaula'],    // 9 Stinger
      [262.69, -37.29, 'Lesath'],    // 10 Stinger twin
    ],
    edges: [
      [1, 2], [2, 3],                // Pincer brow arc
      [2, 0], [0, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], // Curved tail & sting
    ],
  },
  {
    id: 'canismajor',
    latinName: 'CANIS MAJOR',
    englishTitle: 'Great Hound',
    raMin: 94,
    raMax: 113,
    decMin: -33,
    decMax: -13,
    accentColor: '#e2e8f0',
    stars: [
      [101.29, -16.72, 'Sirius'],    // 0
      [95.67, -17.96, 'Mirzam'],     // 1 Front paw
      [104.66, -28.97, 'Adhara'],    // 2 Hind leg
      [107.10, -26.39, 'Wezen'],     // 3 Rump
      [111.02, -29.30, 'Aludra'],    // 4 Tail
      [105.94, -15.63],              // 5 Muliphein (Head)
    ],
    edges: [
      [0, 1], [0, 5], [0, 3], [3, 2], [3, 4],
    ],
  },
  {
    id: 'lyra',
    latinName: 'LYRA',
    englishTitle: 'Celestial Harp',
    raMin: 277,
    raMax: 290,
    decMin: 31,
    decMax: 41,
    accentColor: '#93c5fd',
    stars: [
      [279.23, 38.78, 'Vega'],       // 0
      [281.08, 39.67, 'Eps Lyr'],    // 1
      [281.19, 37.60, 'Zeta Lyr'],   // 2
      [282.52, 33.36, 'Sheliak'],    // 3
      [284.74, 32.69, 'Sulafat'],    // 4
      [283.63, 36.90, 'Delta Lyr'],  // 5
    ],
    edges: [
      [0, 1], [0, 2], [1, 2],
      [2, 3], [3, 4], [4, 5], [5, 2],
    ],
  },
  {
    id: 'crux',
    latinName: 'CRUX',
    englishTitle: 'Southern Cross',
    raMin: 180,
    raMax: 196,
    decMin: -66,
    decMax: -55,
    accentColor: '#2fdbc4',
    stars: [
      [186.65, -63.10, 'Acrux'],     // 0 South foot
      [187.79, -57.11, 'Gacrux'],    // 1 North top
      [191.93, -59.69, 'Mimosa'],    // 2 East arm
      [183.79, -58.75, 'Imai'],      // 3 West arm
    ],
    edges: [
      [0, 1], [2, 3],
    ],
  },
];

/**
 * Generates an antiquarian Uranometria / Hevelius historical star chart engraving
 * as a transparent procedural CanvasTexture for spherical sky projection.
 */
function createMythArtworkTexture(def: MythConstellationDef): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Project RA/Dec to 2D artwork canvas coordinates matching spherical UV mapping:
  // u = (raMax - ra) / spanRa, canvas_y = (1 - v) * size
  const spanRa = Math.max(def.raMax - def.raMin, 1);
  const spanDec = Math.max(def.decMax - def.decMin, 1);
  const toXY = (ra: number, dec: number): [number, number] => {
    const u = (def.raMax - ra) / spanRa;
    const v = (dec - def.decMin) / spanDec;
    return [u * size, (1 - v) * size];
  };

  // 1. Soft atmospheric radial cartography vignette (parchment gold & nebula cyan glow)
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
  rad.addColorStop(0, 'rgba(229, 193, 88, 0.16)');
  rad.addColorStop(0.55, 'rgba(56, 189, 248, 0.09)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Subtle antiquarian framing arcs (faint historical atlas border corners)
  ctx.strokeStyle = 'rgba(229, 193, 88, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.setLineDash([]);

  // 2. Mythological Artistic Silhouette Figure (engraved brass-gold illustration)
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 208, 118, 0.72)';
  ctx.fillStyle = 'rgba(245, 208, 118, 0.12)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;

  const p = (idx: number) => toXY(def.stars[idx][0], def.stars[idx][1]);

  if (def.id === 'orion') {
    const [bx, by] = p(0); // Betelgeuse
    const [blx, bly] = p(1); // Bellatrix
    const [mx, my] = p(2); // Meissa
    const [ax, ay] = p(3); // Alnitak
    const [nx, ny] = p(5); // Mintaka
    const [sx, sy] = p(6); // Saiph
    const [rx, ry] = p(7); // Rigel
    const [cxTop, cyTop] = p(12); // Club tip
    const [shTopX, shTopY] = p(14); // Shield top
    const [shBotX, shBotY] = p(17); // Shield bottom

    // Torso tunic & warrior skirt
    ctx.beginPath();
    ctx.moveTo(bx - 16, by);
    ctx.quadraticCurveTo(mx, my - 24, blx + 16, bly);
    ctx.lineTo(nx + 18, ny + 8);
    ctx.lineTo(rx + 22, ry + 14);
    ctx.lineTo(ax - 6, ry + 4);
    ctx.lineTo(sx - 20, sy + 12);
    ctx.lineTo(ax - 18, ay + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet / Head crest at Meissa
    ctx.beginPath();
    ctx.arc(mx, my - 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 10, my - 22);
    ctx.quadraticCurveTo(mx, my - 40, mx + 16, my - 20);
    ctx.stroke();

    // Raised wooden club arm
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo((bx + cxTop) * 0.5 - 24, (by + cyTop) * 0.5, cxTop, cyTop);
    ctx.ellipse(cxTop, cyTop, 10, 26, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Curved Lion-Pelt Shield
    ctx.beginPath();
    ctx.moveTo(shTopX - 6, shTopY - 14);
    ctx.quadraticCurveTo(shTopX + 46, (shTopY + shBotY) * 0.5, shBotX + 6, shBotY + 14);
    ctx.quadraticCurveTo(shTopX + 12, (shTopY + shBotY) * 0.5, shTopX - 6, shTopY - 14);
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'ursamajor') {
    const [dx, dy] = p(0); // Dubhe
    const [px, py] = p(2); // Phecda
    const [tx, ty] = p(6); // Alkaid (tail tip)
    const [snx, sny] = p(8); // Muscida (snout)
    const [p1x, p1y] = p(9); // Front paw
    const [p2x, p2y] = p(12); // Back paw

    ctx.beginPath();
    ctx.moveTo(snx, sny);
    ctx.quadraticCurveTo(dx, dy - 38, tx + 14, ty - 12); // Back arch to tail
    ctx.quadraticCurveTo(tx + 4, ty + 18, px + 36, py + 10); // Tail belly
    ctx.lineTo(p2x, p2y + 12); // Hind leg
    ctx.lineTo(px, py + 24);
    ctx.quadraticCurveTo((px + p1x) * 0.5, p1y + 4, p1x, p1y + 14); // Belly & foreleg
    ctx.lineTo(snx + 28, sny + 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bear ear & hatching strokes
    ctx.beginPath();
    ctx.arc(snx + 34, sny - 12, 8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  } else if (def.id === 'cygnus') {
    const [dx, dy] = p(0); // Deneb tail
    const [sx, sy] = p(1); // Sadr chest
    const [ax, ay] = p(2); // Albireo beak
    const [wx1, wy1] = p(4); // Wing E
    const [wx2, wy2] = p(6); // Wing W

    // Outstretched feathered swan wings & long neck
    ctx.beginPath();
    ctx.moveTo(dx, dy - 18);
    ctx.quadraticCurveTo(sx - 40, sy - 50, wx1, wy1);
    ctx.quadraticCurveTo((wx1 + sx) * 0.5, sy + 28, sx + 12, sy + 16);
    ctx.lineTo(ax, ay); // Neck to beak
    ctx.lineTo(sx - 12, sy + 16);
    ctx.quadraticCurveTo((wx2 + sx) * 0.5, sy + 28, wx2, wy2);
    ctx.quadraticCurveTo(sx + 40, sy - 50, dx, dy - 18);
    ctx.fill();
    ctx.stroke();

    // Feather ribbing
    for (let f = 1; f <= 4; f++) {
      const t = f / 5;
      ctx.beginPath();
      ctx.moveTo(sx + (wx1 - sx) * t, sy + (wy1 - sy) * t);
      ctx.lineTo(sx + (wx1 - sx) * t - 8, sy + (wy1 - sy) * t + 26);
      ctx.moveTo(sx + (wx2 - sx) * t, sy + (wy2 - sy) * t);
      ctx.lineTo(sx + (wx2 - sx) * t + 8, sy + (wy2 - sy) * t + 26);
      ctx.stroke();
    }
  } else if (def.id === 'taurus') {
    const [alx, aly] = p(0); // Aldebaran
    const [nx, ny] = p(2);   // Nose
    const [h1x, h1y] = p(5); // Elnath horn tip
    const [h2x, h2y] = p(6); // South horn tip
    const [plx, ply] = p(7); // Pleiades

    // Bull head, neck shoulder, and sweeping horns
    ctx.beginPath();
    ctx.moveTo(h1x, h1y);
    ctx.quadraticCurveTo(alx - 24, aly - 30, alx + 10, aly - 12);
    ctx.lineTo(nx, ny);
    ctx.lineTo(alx + 12, aly + 24);
    ctx.quadraticCurveTo(alx - 18, aly + 14, h2x, h2y);
    ctx.quadraticCurveTo(alx - 45, aly, h1x, h1y);
    ctx.fill();
    ctx.stroke();

    // Muscular forequarters sweeping to Pleiades
    ctx.beginPath();
    ctx.ellipse(plx - 10, ply + 20, 48, 34, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'scorpius') {
    const [g1x, g1y] = p(1);
    const [g2x, g2y] = p(3);
    const [ax, ay] = p(0);
    const [s5x, s5y] = p(5);
    const [s8x, s8y] = p(8);
    const [stx, sty] = p(9);

    // Scorpion carapace & outstretched claws
    ctx.beginPath();
    ctx.ellipse(ax, ay - 6, 36, 20, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(g1x + 12, g1y + 12);
    ctx.quadraticCurveTo(g1x + 35, g1y - 26, g1x - 10, g1y - 34);
    ctx.moveTo(g2x + 10, g2y + 8);
    ctx.quadraticCurveTo(g2x + 38, g2y + 24, g2x + 4, g2y + 42);
    // Tail curve segments
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(s5x + 18, s5y, s8x, s8y + 8);
    ctx.quadraticCurveTo(stx - 24, sty + 18, stx, sty);
    ctx.stroke();
  } else if (def.id === 'cassiopeia') {
    // Enthroned Queen silhouette behind the iconic W
    const [sx, sy] = p(1);
    const [rx, ry] = p(3);
    ctx.beginPath();
    ctx.moveTo(sx - 44, sy + 70);
    ctx.lineTo(sx - 44, sy - 60);
    ctx.lineTo(rx + 48, ry - 60);
    ctx.lineTo(rx + 48, ry + 70);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse((sx + rx) * 0.5, (sy + ry) * 0.5, 58, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'canismajor') {
    const [sx, sy] = p(0);
    const [mx, my] = p(1);
    const [wx, wy] = p(3);
    const [ax, ay] = p(2);
    ctx.beginPath();
    ctx.moveTo(mx - 12, my + 12);
    ctx.quadraticCurveTo(sx, sy - 28, wx + 18, wy);
    ctx.lineTo(ax + 10, ay + 16);
    ctx.lineTo(sx + 10, sy + 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'lyra') {
    const [vx, vy] = p(0);
    const [shx, shy] = p(3);
    const [sux, suy] = p(4);
    // Classical tortoise-shell golden lyre + strings
    ctx.beginPath();
    ctx.ellipse((shx + sux) * 0.5, (shy + suy) * 0.5 + 14, 42, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(shx - 24, shy);
    ctx.quadraticCurveTo(vx - 30, vy - 10, vx + 30, vy - 12);
    ctx.quadraticCurveTo(sux + 28, suy - 10, sux + 22, suy);
    ctx.stroke();
    for (let s = -2; s <= 2; s++) {
      ctx.beginPath();
      ctx.moveTo((shx + sux) * 0.5 + s * 10, vy + 8);
      ctx.lineTo((shx + sux) * 0.5 + s * 10, shy + 10);
      ctx.stroke();
    }
  } else if (def.id === 'crux') {
    // Antiquarian Southern Cross Astrolabe Compass Ring
    const [acX, acY] = p(0);
    const [gaX, gaY] = p(1);
    const midX = (acX + gaX) * 0.5;
    const midY = (acY + gaY) * 0.5;
    ctx.beginPath();
    ctx.arc(midX, midY, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 114, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(midX + Math.cos(a) * 114, midY + Math.sin(a) * 114);
      ctx.lineTo(midX + Math.cos(a) * 130, midY + Math.sin(a) * 130);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Engraved Historical Latin + Mythological Nomenclature Banner
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(245, 212, 122, 0.92)';
  ctx.fillText(def.latinName, size * 0.5, size - 44);
  ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
  ctx.fillText(def.englishTitle.toUpperCase(), size * 0.5, size - 24);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a spherical patch BufferGeometry wrapping strictly on the celestial sphere
 * (radius R) so mythological plates match exact J2000 (RA, Dec) sky coordinates.
 */
function createSphericalPatchGeometry(
  raMin: number,
  raMax: number,
  decMin: number,
  decMax: number,
  radius: number,
  segU = 14,
  segV = 14
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const out = { x: 0, y: 0, z: 0 };

  for (let iy = 0; iy <= segV; iy++) {
    const v = iy / segV;
    const dec = decMin + v * (decMax - decMin);
    for (let ix = 0; ix <= segU; ix++) {
      const u = ix / segU;
      // Viewing from inside sphere looking outward: increasing RA moves left -> right = decreasing RA
      const ra = raMax - u * (raMax - raMin);
      raDecToScene(ra, dec, radius, out);
      positions.push(out.x, out.y, out.z);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iy = 0; iy < segV; iy++) {
    for (let ix = 0; ix < segU; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSkyMarkerSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 24);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(16, 3, 1);
  return sprite;
}

export interface ConstellationOverlaysHandle {
  group: THREE.Group;
  setVisibilityFactor: (opacityFactor: number) => void;
  dispose: () => void;
}

/**
 * Builds the toggleable 4D Sky Sphere Constellation Overlays layer:
 * 1. Historical Celestial Sphere Graticule (RA meridians, Dec circles, Ecliptic, Galactic Plane)
 * 2. Complete Multi-Star Historical Star Chart Polylines & Star Nodes
 * 3. Mythological Artistic Engraved Atlas Plates curved onto the sky sphere
 */
export function createConstellationSkyOverlays(
  skyRadius = 175.4,
  maxAnisotropy = 4
): ConstellationOverlaysHandle {
  const group = new THREE.Group();
  group.name = 'constellation_4d_sky_overlays';

  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const materialTargets: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

  const tmp = { x: 0, y: 0, z: 0 };

  // A. HISTORICAL CELESTIAL SPHERE GRATICULE (RA hour lines & Dec parallels)
  const gratVerts: number[] = [];
  // Declination parallels (-60, -30, 0 equator, +30, +60)
  [-60, -30, 0, 30, 60].forEach((dec) => {
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const ra1 = (i / steps) * 360;
      const ra2 = ((i + 1) / steps) * 360;
      raDecToScene(ra1, dec, skyRadius + 1.4, tmp);
      gratVerts.push(tmp.x, tmp.y, tmp.z);
      raDecToScene(ra2, dec, skyRadius + 1.4, tmp);
      gratVerts.push(tmp.x, tmp.y, tmp.z);
    }
  });
  // Right Ascension hour circles (every 30 deg / 2h)
  for (let ra = 0; ra < 360; ra += 30) {
    const steps = 48;
    for (let i = 0; i < steps; i++) {
      const dec1 = -82 + (i / steps) * 164;
      const dec2 = -82 + ((i + 1) / steps) * 164;
      raDecToScene(ra, dec1, skyRadius + 1.4, tmp);
      gratVerts.push(tmp.x, tmp.y, tmp.z);
      raDecToScene(ra, dec2, skyRadius + 1.4, tmp);
      gratVerts.push(tmp.x, tmp.y, tmp.z);
    }
  }
  const gratGeo = new THREE.BufferGeometry();
  gratGeo.setAttribute('position', new THREE.Float32BufferAttribute(gratVerts, 3));
  const gratMat = new THREE.LineBasicMaterial({
    color: '#c8a45d',
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  disposableGeometries.push(gratGeo);
  disposableMaterials.push(gratMat);
  materialTargets.push({ mat: gratMat, baseOpacity: 0.17 });
  group.add(new THREE.LineSegments(gratGeo, gratMat));

  // B. ECLIPTIC GREAT CIRCLE (23.439 deg obliquity)
  const eclipticPts: THREE.Vector3[] = [];
  const obliq = (23.4392911 * Math.PI) / 180;
  for (let i = 0; i <= 128; i++) {
    const lam = (i / 128) * Math.PI * 2;
    const xEq = Math.cos(lam);
    const yEq = Math.cos(obliq) * Math.sin(lam);
    const zEq = Math.sin(obliq) * Math.sin(lam);
    // Map Equatorial Cartesian (xEq, yEq, zEq) to raDecToScene frame (xEq, zEq, -yEq)
    eclipticPts.push(
      new THREE.Vector3(
        xEq * (skyRadius + 1.1),
        zEq * (skyRadius + 1.1),
        -yEq * (skyRadius + 1.1)
      )
    );
  }
  const eclipticGeo = new THREE.BufferGeometry().setFromPoints(eclipticPts);
  const eclipticMat = new THREE.LineBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  disposableGeometries.push(eclipticGeo);
  disposableMaterials.push(eclipticMat);
  materialTargets.push({ mat: eclipticMat, baseOpacity: 0.28 });
  group.add(new THREE.LineLoop(eclipticGeo, eclipticMat));

  // C. GALACTIC EQUATOR GREAT CIRCLE (J2000 NGP RA 192.8595, Dec +27.1283)
  raDecToScene(192.85948, 27.12825, 1, tmp);
  const ngp = new THREE.Vector3(tmp.x, tmp.y, tmp.z).normalize();
  const galU = new THREE.Vector3(0, 1, 0).cross(ngp).normalize();
  const galV = ngp.clone().cross(galU).normalize();
  const galPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    const v = galU.clone().multiplyScalar(Math.cos(a)).addScaledVector(galV, Math.sin(a));
    galPts.push(v.multiplyScalar(skyRadius + 1.2));
  }
  const galGeo = new THREE.BufferGeometry().setFromPoints(galPts);
  const galMat = new THREE.LineBasicMaterial({
    color: '#f59e0b',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  disposableGeometries.push(galGeo);
  disposableMaterials.push(galMat);
  materialTargets.push({ mat: galMat, baseOpacity: 0.22 });
  group.add(new THREE.LineLoop(galGeo, galMat));

  // Reference Markers on Celestial Equator & Poles
  const markers: Array<{ ra: number; dec: number; label: string; color: string }> = [
    { ra: 0, dec: 2, label: '♈ 00h Equinox', color: '#38bdf8' },
    { ra: 90, dec: 25, label: '06h Solstice', color: '#38bdf8' },
    { ra: 180, dec: 2, label: '♎ 12h Virgo Axis', color: '#38bdf8' },
    { ra: 270, dec: -25, label: '18h Galactic Core', color: '#f59e0b' },
  ];
  markers.forEach((m) => {
    raDecToScene(m.ra, m.dec, skyRadius + 0.5, tmp);
    const sp = createSkyMarkerSprite(m.label, m.color);
    sp.position.set(tmp.x, tmp.y, tmp.z);
    disposableMaterials.push(sp.material);
    if (sp.material.map) disposableTextures.push(sp.material.map);
    materialTargets.push({ mat: sp.material, baseOpacity: 0.78 });
    group.add(sp);
  });

  // D. FULL HISTORICAL STAR CHART LINES + VERTEX STAR NODES + MYTHOLOGICAL ARTWORK PLATES
  const chartCyanVerts: number[] = [];
  const chartGoldVerts: number[] = [];
  const starNodeVerts: number[] = [];

  MYTH_CONSTELLATIONS.forEach((def) => {
    const worldPts = def.stars.map(([ra, dec]) => {
      const v = { x: 0, y: 0, z: 0 };
      raDecToScene(ra, dec, skyRadius, v);
      starNodeVerts.push(v.x, v.y, v.z);
      return v;
    });

    def.edges.forEach(([aIdx, bIdx]) => {
      const a = worldPts[aIdx];
      const b = worldPts[bIdx];
      if (!a || !b) return;
      chartCyanVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      // Parallel slightly offset antique gold chart frame line at +0.35 radius
      chartGoldVerts.push(
        a.x * 1.002,
        a.y * 1.002,
        a.z * 1.002,
        b.x * 1.002,
        b.y * 1.002,
        b.z * 1.002
      );
    });

    // Mythological Artistic Engraved Plate on Curved Spherical Patch
    const tex = createMythArtworkTexture(def);
    tex.anisotropy = maxAnisotropy;
    const patchGeo = createSphericalPatchGeometry(
      def.raMin,
      def.raMax,
      def.decMin,
      def.decMax,
      skyRadius + 0.9,
      14,
      14
    );
    const patchMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const patchMesh = new THREE.Mesh(patchGeo, patchMat);
    patchMesh.name = `myth_plate_${def.id}`;
    group.add(patchMesh);

    disposableTextures.push(tex);
    disposableGeometries.push(patchGeo);
    disposableMaterials.push(patchMat);
    materialTargets.push({ mat: patchMat, baseOpacity: 0.86 });
  });

  if (chartCyanVerts.length > 0) {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(chartCyanVerts, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableGeometries.push(lineGeo);
    disposableMaterials.push(lineMat);
    materialTargets.push({ mat: lineMat, baseOpacity: 0.62 });
    group.add(new THREE.LineSegments(lineGeo, lineMat));
  }

  if (chartGoldVerts.length > 0) {
    const goldGeo = new THREE.BufferGeometry();
    goldGeo.setAttribute('position', new THREE.Float32BufferAttribute(chartGoldVerts, 3));
    const goldMat = new THREE.LineBasicMaterial({
      color: '#f5d076',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableGeometries.push(goldGeo);
    disposableMaterials.push(goldMat);
    materialTargets.push({ mat: goldMat, baseOpacity: 0.36 });
    group.add(new THREE.LineSegments(goldGeo, goldMat));
  }

  if (starNodeVerts.length > 0) {
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(starNodeVerts, 3));
    const nodeMat = new THREE.PointsMaterial({
      color: '#fef08a',
      size: 2.3,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    disposableGeometries.push(nodeGeo);
    disposableMaterials.push(nodeMat);
    materialTargets.push({ mat: nodeMat, baseOpacity: 0.85 });
    group.add(new THREE.Points(nodeGeo, nodeMat));
  }

  const setVisibilityFactor = (factor: number) => {
    const clamped = THREE.MathUtils.clamp(factor, 0, 1);
    group.visible = clamped > 0.01;
    for (const target of materialTargets) {
      target.mat.opacity = target.baseOpacity * clamped;
    }
  };

  const dispose = () => {
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
    disposableTextures.forEach((t) => t.dispose());
  };

  return { group, setVisibilityFactor, dispose };
}
