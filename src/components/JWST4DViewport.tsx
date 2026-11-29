import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import {
  createMilkyWayBarredSpiral,
  createVoyager3DModel,
  createComet3DModel,
  createSaturnModel,
} from './SpacecraftAndComets';

export type JWSTTargetId =
  | 'lhs475b_target'
  | 'k218b_target'
  | 'trappist1e_target'
  | 'gliese12b_target'
  | 'wasp39b_target'
  | 'wasp96b'
  | 'carina'
  | 'smacs0723'
  | 'pillars'
  | 'm87jet'
  | 'jupiter_aurora'
  | 'halley_target'
  | 'voyager1_target'
  | 'saturn_target'
  | 'orion_m42_target'
  | 'milkyway_core_target';

export type LODLevel = 'ULTRA' | 'HIGH' | 'BALANCED' | 'ECO';
export type CameraVantage = 'DEFAULT' | 'FRONT' | 'SIDE' | 'POLAR' | 'CLOSE';

export interface ViewportPerfStats {
  fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  droppedFrames: number;
  lodLevel: LODLevel;
  pixelRatio: number;
  particleRatio: number;
  autoDownsampled: boolean;
}

export interface CameraPositionReadout {
  x: number;
  y: number;
  z: number;
  dist: number;
}

export interface JWST4DViewportProps {
  targetId: string;
  wavelengthUm: number; // 0.6 to 28.0 microns (4th-D spectral slice)
  timePhase: number; // Continuous 4D temporal coordinate
  isPlaying4D: boolean;
  timeRate4D: number;
  showSpacetimeGrid: boolean;
  showSpikes: boolean;
  showMicroshutters: boolean;
  showGuider: boolean;
  compact?: boolean;
  lodMode?: 'AUTO' | LODLevel;
  opticalViewMode?: 'ORBITAL' | 'HIGH_MAG';
  transitionSeq?: number;
  cameraVantage?: CameraVantage;
  vantageSeq?: number;
  panNudge?: { dx: number; dy: number; dz: number; seq: number };
  realImageUrl?: string | null;
  realImageBlend?: number;
  onPerformanceUpdate?: (stats: ViewportPerfStats) => void;
  onCameraMove?: (pos: CameraPositionReadout) => void;
  className?: string;
}

// Pre-allocated scratch helpers (zero per-frame allocations)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|Softpipe|Microsoft Basic/i.test(str);
    }
  } catch {
    // Ignore extension errors
  }
  return false;
}

function createPRNG(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface PlanetTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

// High-resolution 1024x512 procedural albedo, relief bump, roughness, and emissive maps
function createPlanetTextures(
  mode: 'rocky' | 'hycean' | 'trappist' | 'gliese' | 'hotgas' | 'jupiter'
): PlanetTextureSet {
  const w = 1024;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  let emissiveCanvas: HTMLCanvasElement | undefined;
  let ectx: CanvasRenderingContext2D | null = null;

  const rand = createPRNG(mode.length * 9173 + 137);

  // Neutral defaults for bump (mid-gray) and roughness
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#999999';
  rctx.fillRect(0, 0, w, h);

  if (mode === 'rocky') {
    // LHS 475 b: tidally locked basalt crust + cratered highlands + incandescent substellar magma fissures
    emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
    ectx = emissiveCanvas.getContext('2d')!;
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, '#12151f');
    grad.addColorStop(0.28, '#232024');
    grad.addColorStop(0.45, '#592818');
    grad.addColorStop(0.5, '#7c3416');
    grad.addColorStop(0.55, '#592818');
    grad.addColorStop(0.72, '#232024');
    grad.addColorStop(1.0, '#12151f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    rctx.fillStyle = '#cfcfcf';
    rctx.fillRect(0, 0, w, h);

    // Maria & highlands
    for (let i = 0; i < 650; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 3 + rand() * 24;
      const isDark = rand() > 0.48;
      ctx.fillStyle = isDark ? 'rgba(14, 13, 18, 0.45)' : 'rgba(130, 102, 86, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Crater rim relief on bumpMap
      bctx.strokeStyle = 'rgba(225, 225, 225, 0.35)';
      bctx.lineWidth = 1.6;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.stroke();
      bctx.fillStyle = 'rgba(40, 40, 40, 0.28)';
      bctx.fill();
    }

    // Incandescent lava oceans & tectonic fractures on substellar hemisphere
    for (let i = 0; i < 160; i++) {
      const cx = w * 0.5 + (rand() - 0.5) * (w * 0.34);
      const cy = h * 0.14 + rand() * (h * 0.72);
      const col = rand() > 0.32 ? 'rgba(255, 118, 30, 0.88)' : 'rgba(255, 222, 110, 0.95)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.0 + rand() * 2.4;
      ectx.strokeStyle = col;
      ectx.lineWidth = ctx.lineWidth * 1.15;

      ctx.beginPath();
      ectx.beginPath();
      ctx.moveTo(cx, cy);
      ectx.moveTo(cx, cy);
      let px = cx;
      let py = cy;
      for (let s = 0; s < 6; s++) {
        px += (rand() - 0.5) * 34;
        py += (rand() - 0.5) * 24;
        ctx.lineTo(px, py);
        ectx.lineTo(px, py);
      }
      ctx.stroke();
      ectx.stroke();
    }
  } else if (mode === 'hycean') {
    // K2-18 b: Mirror-specular global Hycean liquid ocean + deep cyan-sapphire bands + storm vortices
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#06213b');
    bg.addColorStop(0.25, '#0b4a70');
    bg.addColorStop(0.5, '#0b6d8f');
    bg.addColorStop(0.75, '#0b4a70');
    bg.addColorStop(1, '#06213b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Specular liquid ocean base (low roughness = glossy water glints)
    rctx.fillStyle = '#2a2a2a';
    rctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 95; i++) {
      const y = rand() * h;
      const bh = 3 + rand() * 18;
      ctx.fillStyle =
        rand() > 0.4
          ? `rgba(94, 234, 212, ${0.07 + rand() * 0.14})`
          : `rgba(186, 230, 253, ${0.06 + rand() * 0.12})`;
      ctx.fillRect(0, y, w, bh);
    }

    // Brighter diffuse cloud systems (higher roughness on clouds)
    for (let i = 0; i < 48; i++) {
      const x = rand() * w;
      const y = 30 + rand() * (h - 60);
      const rx = 18 + rand() * 52;
      const ry = 7 + rand() * 16;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
      g.addColorStop(0, 'rgba(232, 253, 255, 0.52)');
      g.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
      g.addColorStop(1, 'rgba(12, 74, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fill();

      rctx.fillStyle = 'rgba(210, 210, 210, 0.45)';
      rctx.beginPath();
      rctx.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
      rctx.fill();
    }
  } else if (mode === 'trappist') {
    // TRAPPIST-1 e: Habitable eyeball ocean world with glacial outer continents + archipelago reliefs
    ctx.fillStyle = '#cfe5f7';
    ctx.fillRect(0, 0, w, h);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, 0, w, h);

    const eye = ctx.createRadialGradient(w * 0.5, h * 0.5, 22, w * 0.5, h * 0.5, w * 0.34);
    eye.addColorStop(0.0, '#074e78');
    eye.addColorStop(0.52, '#0d709c');
    eye.addColorStop(0.72, '#38bdf8');
    eye.addColorStop(0.88, '#d9eefc');
    eye.addColorStop(1.0, '#9ebbd6');
    ctx.fillStyle = eye;
    ctx.fillRect(0, 0, w, h);

    // Specular ocean eye
    rctx.fillStyle = '#2c2c2c';
    rctx.beginPath();
    rctx.arc(w * 0.5, h * 0.5, w * 0.24, 0, Math.PI * 2);
    rctx.fill();

    // Volcanic island chains & mossy coastal shelves
    for (let i = 0; i < 90; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 30 + rand() * 210;
      const x = w * 0.5 + Math.cos(angle) * dist;
      const y = h * 0.5 + Math.sin(angle) * dist * 0.65;
      const rx = 6 + rand() * 24;
      const ry = 4 + rand() * 14;
      const rot = rand() * Math.PI;
      ctx.fillStyle = rand() > 0.42 ? 'rgba(128, 104, 76, 0.78)' : 'rgba(52, 138, 96, 0.65)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = 'rgba(235, 235, 235, 0.5)';
      bctx.beginPath();
      bctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      bctx.fill();

      rctx.fillStyle = '#bdbdbd';
      rctx.beginPath();
      rctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      rctx.fill();
    }
  } else if (mode === 'gliese') {
    // Gliese 12 b: Temperate creamy ochre & pale turquoise atmospheric bands
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#475569');
    bg.addColorStop(0.22, '#9a7a54');
    bg.addColorStop(0.5, '#e2be89');
    bg.addColorStop(0.78, '#956f4d');
    bg.addColorStop(1, '#475569');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 120; i++) {
      const y = rand() * h;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(254, 235, 198, ${0.14 + rand() * 0.2})`
          : `rgba(94, 185, 174, ${0.08 + rand() * 0.14})`;
      ctx.fillRect(0, y, w, 3 + rand() * 12);
    }
  } else if (mode === 'hotgas') {
    // WASP-39 b / WASP-96 b: Turbulent glowing sulfur-amber & cobalt equatorial super-rotation jets
    emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
    ectx = emissiveCanvas.getContext('2d')!;
    ectx.fillStyle = '#080402';
    ectx.fillRect(0, 0, w, h);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#172033');
    bg.addColorStop(0.18, '#7c3a14');
    bg.addColorStop(0.45, '#ea9c42');
    bg.addColorStop(0.54, '#fcd07e');
    bg.addColorStop(0.82, '#7a3e16');
    bg.addColorStop(1, '#172033');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 150; i++) {
      const y = rand() * h;
      const bh = 3 + rand() * 10;
      const isBright = rand() > 0.45;
      ctx.fillStyle = isBright
        ? `rgba(255, 224, 152, ${0.12 + rand() * 0.22})`
        : `rgba(56, 146, 212, ${0.14 + rand() * 0.22})`;
      ctx.fillRect(0, y, w, bh);
      if (isBright) {
        ectx.fillStyle = `rgba(255, 128, 38, ${0.1 + rand() * 0.22})`;
        ectx.fillRect(0, y, w, bh);
      }
    }

    for (let i = 0; i < 40; i++) {
      const x = rand() * w;
      const y = h * 0.2 + rand() * h * 0.6;
      ctx.fillStyle = 'rgba(255, 174, 88, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x, y, 28 + rand() * 44, 6 + rand() * 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Jupiter: Rich belts, blue-gray equatorial festoons, white ovals & Great Red Spot
    const bands = [
      { pos: 0.0, col: '#4e4b47' },
      { pos: 0.12, col: '#8e7c6a' },
      { pos: 0.22, col: '#ebd9bd' },
      { pos: 0.32, col: '#b3613c' },
      { pos: 0.42, col: '#f4e8d2' },
      { pos: 0.49, col: '#7d8a99' }, // Equatorial festoon slate
      { pos: 0.54, col: '#dfbf96' },
      { pos: 0.63, col: '#a44e30' },
      { pos: 0.74, col: '#ede0c9' },
      { pos: 0.85, col: '#8a7767' },
      { pos: 1.0, col: '#454852' },
    ];
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bands.forEach((b) => bg.addColorStop(b.pos, b.col));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 240; i++) {
      const y = rand() * h;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 248, 232, 0.18)' : 'rgba(84, 38, 22, 0.15)';
      ctx.fillRect(0, y, w, 1 + rand() * 6);
      bctx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.18)' : 'rgba(80,80,80,0.18)';
      bctx.fillRect(0, y, w, 2 + rand() * 5);
    }

    // Blue-grey equatorial festoon plumes
    for (let i = 0; i < 18; i++) {
      const fx = (i / 18) * w + rand() * 24;
      const fy = h * 0.48;
      ctx.fillStyle = 'rgba(72, 102, 134, 0.48)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 20, 9, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Great Red Spot
    const grsX = w * 0.56;
    const grsY = h * 0.63;
    const grs = ctx.createRadialGradient(grsX, grsY, 4, grsX, grsY, 52);
    grs.addColorStop(0.0, '#d94d26');
    grs.addColorStop(0.42, '#c03d22');
    grs.addColorStop(0.75, '#f2d8b4');
    grs.addColorStop(1.0, 'rgba(164, 78, 48, 0)');
    ctx.fillStyle = grs;
    ctx.beginPath();
    ctx.ellipse(grsX, grsY, 52, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner swirl ring inside GRS
    ctx.strokeStyle = 'rgba(255, 212, 165, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(grsX, grsY, 30, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    // White anticyclonic ovals
    for (let i = 0; i < 6; i++) {
      const ox = w * (0.12 + i * 0.16);
      const oy = h * 0.72;
      ctx.fillStyle = 'rgba(252, 246, 236, 0.8)';
      ctx.beginPath();
      ctx.ellipse(ox, oy, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  let emissiveMap: THREE.CanvasTexture | undefined;
  if (emissiveCanvas) {
    emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  }

  return { map, bumpMap, roughnessMap, emissiveMap };
}

// Translucent drifting cloud deck texture for atmospheric worlds
function createCloudLayerTexture(seed: number, tint: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = createPRNG(seed);

  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = 24 + rand() * (h - 48);
    const rx = 24 + rand() * 88;
    const ry = 5 + rand() * 16;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRadialGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJWSTSpikeTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 42);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.25, 'rgba(255, 224, 150, 0.85)');
  core.addColorStop(0.6, 'rgba(227, 162, 59, 0.25)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, s, s);

  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  angles.forEach((a) => {
    const dx = Math.cos(a) * 122;
    const dy = Math.sin(a) * 122;
    const lg = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    lg.addColorStop(0, 'rgba(227, 162, 59, 0)');
    lg.addColorStop(0.38, 'rgba(255, 218, 140, 0.55)');
    lg.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    lg.addColorStop(0.62, 'rgba(255, 218, 140, 0.55)');
    lg.addColorStop(1, 'rgba(227, 162, 59, 0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
  });

  const sg = ctx.createLinearGradient(cx - 72, cy, cx + 72, cy);
  sg.addColorStop(0, 'rgba(120, 210, 255, 0)');
  sg.addColorStop(0.5, 'rgba(180, 235, 255, 0.45)');
  sg.addColorStop(1, 'rgba(120, 210, 255, 0)');
  ctx.strokeStyle = sg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy);
  ctx.lineTo(cx + 72, cy);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAtmosphereShader(colorHex: string, intensity = 1.1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uLambda: { value: 2.0 },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uLambda;
      uniform float uIntensity;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - clamp(abs(dot(viewDir, vNormal)), 0.0, 1.0), 2.6);
        float shimmer = 0.92 + 0.08 * sin(uTime * 1.8 + vWorldPos.y * 3.0);
        vec3 irShift = mix(uColor, vec3(1.0, 0.55, 0.25), clamp((uLambda - 4.0) / 20.0, 0.0, 0.65));
        gl_FragColor = vec4(irShift * (1.25 * shimmer), clamp(rim * uIntensity, 0.0, 0.95));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

function createSpacetimeGrid(wellStrength = 1.4): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const geom = new THREE.PlaneGeometry(24, 24, 96, 96);
  geom.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLambda: { value: 2.0 },
      uWellCenter: { value: new THREE.Vector3(0, 0, 0) },
      uWellCenter2: { value: new THREE.Vector3(99, 0, 99) },
      uStrength: { value: wellStrength },
      uStrength2: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vGridUv;
      varying float vDepth;
      uniform float uTime;
      uniform vec3 uWellCenter;
      uniform vec3 uWellCenter2;
      uniform float uStrength;
      uniform float uStrength2;
      void main() {
        vGridUv = uv * 24.0;
        vec3 p = position;
        float d1 = length(p.xz - uWellCenter.xz);
        float d2 = length(p.xz - uWellCenter2.xz);
        float ripple = 0.06 * sin(d1 * 2.4 - uTime * 2.2) * exp(-d1 * 0.16);
        float well1 = -uStrength / (0.65 + d1 * d1 * 0.35);
        float well2 = -uStrength2 / (0.45 + d2 * d2 * 0.55);
        p.y += well1 + well2 + ripple;
        vDepth = clamp(-(well1 + well2) * 0.65, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vGridUv;
      varying float vDepth;
      uniform float uLambda;
      void main() {
        vec2 grid = abs(fract(vGridUv - 0.5) - 0.5) / fwidth(vGridUv);
        float line = min(grid.x, grid.y);
        float lineAlpha = 1.0 - min(line, 1.0);
        float distFade = 1.0 - smoothstep(6.0, 12.0, length(vGridUv - 12.0));
        vec3 baseCol = mix(vec3(0.18, 0.86, 0.77), vec3(0.95, 0.62, 0.22), vDepth);
        vec3 irCol = mix(baseCol, vec3(0.75, 0.45, 0.98), clamp((uLambda - 6.0) / 20.0, 0.0, 0.5));
        gl_FragColor = vec4(irCol, lineAlpha * distFade * (0.28 + vDepth * 0.55));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = -2.35;
  return { mesh, material: mat };
}

export const JWST4DViewport: React.FC<JWST4DViewportProps> = ({
  targetId,
  wavelengthUm,
  timePhase,
  isPlaying4D,
  timeRate4D,
  showSpacetimeGrid,
  showSpikes,
  showMicroshutters,
  showGuider,
  compact = false,
  lodMode = 'AUTO',
  opticalViewMode = 'HIGH_MAG',
  transitionSeq = 0,
  cameraVantage = 'DEFAULT',
  vantageSeq = 0,
  panNudge,
  realImageUrl = null,
  realImageBlend = 0,
  onPerformanceUpdate,
  onCameraMove,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const perfCallbackRef = useRef(onPerformanceUpdate);
  perfCallbackRef.current = onPerformanceUpdate;
  const camMoveCallbackRef = useRef(onCameraMove);
  camMoveCallbackRef.current = onCameraMove;

  const realPlateMeshRef = useRef<THREE.Mesh | null>(null);
  const realPlateMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const realPlateTexRef = useRef<THREE.Texture | null>(null);

  const stateRef = useRef({
    wavelengthUm,
    timePhase,
    isPlaying4D,
    timeRate4D,
    showSpacetimeGrid,
    showSpikes,
    lodMode,
    opticalViewMode,
    transitionSeq,
    cameraVantage,
    vantageSeq,
    panNudge,
    realImageUrl,
    realImageBlend,
  });
  stateRef.current = {
    wavelengthUm,
    timePhase,
    isPlaying4D,
    timeRate4D,
    showSpacetimeGrid,
    showSpikes,
    lodMode,
    opticalViewMode,
    transitionSeq,
    cameraVantage,
    vantageSeq,
    panNudge,
    realImageUrl,
    realImageBlend,
  };

  useEffect(() => {
    const mat = realPlateMatRef.current;
    const mesh = realPlateMeshRef.current;
    if (!mat || !mesh) return;

    if (!realImageUrl) {
      mat.map = null;
      mat.needsUpdate = true;
      mesh.visible = false;
      if (realPlateTexRef.current) {
        realPlateTexRef.current.dispose();
        realPlateTexRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      realImageUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        if (realPlateTexRef.current) {
          realPlateTexRef.current.dispose();
        }
        realPlateTexRef.current = tex;
        mat.map = tex;
        mat.needsUpdate = true;
        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img && img.width && img.height) {
          const aspect = Math.max(0.45, Math.min(2.2, img.width / img.height));
          mesh.scale.set(aspect, 1, 1);
        }
      },
      undefined,
      () => {
        if (!cancelled && mat) {
          mat.map = null;
          mat.needsUpdate = true;
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [realImageUrl, targetId, compact]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let vpWidth = Math.max(container.clientWidth || 640, 200);
    let vpHeight = Math.max(container.clientHeight || 360, 140);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const isSoftwareGl = detectSoftwareWebGL(renderer);
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(nativeDpr, 2));
    renderer.setSize(vpWidth, vpHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020409');

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(42, vpWidth / vpHeight, 0.1, 250);
    camera.position.set(0, 2.0, 8.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.8;
    controls.maxDistance = 28;
    controls.enablePan = true; // Enabled everywhere so user can reposition freely in real time
    controls.screenSpacePanning = true;

    const disposables: Array<{ dispose: () => void }> = [];
    const register = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const adaptiveMeshes: Array<{
      mesh: THREE.Mesh;
      high: THREE.BufferGeometry;
      med: THREE.BufferGeometry;
      low: THREE.BufferGeometry;
    }> = [];
    const registerAdaptiveMesh = (
      mesh: THREE.Mesh,
      high: THREE.BufferGeometry,
      med: THREE.BufferGeometry,
      low: THREE.BufferGeometry
    ) => {
      register(high);
      register(med);
      register(low);
      adaptiveMeshes.push({ mesh, high, med, low });
    };

    const adaptivePoints: Array<{ geom: THREE.BufferGeometry; maxCount: number }> = [];
    const registerAdaptivePoints = (geom: THREE.BufferGeometry, maxCount: number) => {
      adaptivePoints.push({ geom, maxCount });
    };

    const raycastTargets: THREE.Object3D[] = [];

    const ambient = new THREE.AmbientLight(0x28354d, 0.8);
    scene.add(ambient);

    const spikeTex = register(createJWSTSpikeTexture());
    const glowTex = register(createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(110,190,255,0.35)'));

    // Multi-spectral deep background starfield
    const bgRand = createPRNG(1337 + targetId.length * 79);
    const starCount = 1350;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 38 + bgRand() * 52;
      const theta = bgRand() * Math.PI * 2;
      const phi = Math.acos(2 * bgRand() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = bgRand();
      const c = new THREE.Color().setHSL(tint > 0.7 ? 0.08 : tint > 0.3 ? 0.58 : 0.0, 0.55, 0.65 + bgRand() * 0.35);
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const bgStarGeom = register(new THREE.BufferGeometry());
    bgStarGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    bgStarGeom.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    registerAdaptivePoints(bgStarGeom, starCount);
    const bgStarMat = register(
      new THREE.PointsMaterial({
        size: 0.28,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    scene.add(new THREE.Points(bgStarGeom, bgStarMat));

    const spikeGroup = new THREE.Group();
    scene.add(spikeGroup);
    const addSpikeStar = (x: number, y: number, z: number, scale: number, tint = 0xffe4a8) => {
      const mat = register(
        new THREE.SpriteMaterial({
          map: spikeTex,
          color: tint,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, y, z);
      sp.scale.set(scale, scale, 1);
      spikeGroup.add(sp);
      return sp;
    };

    // Real Ingested NASA / SDO / EPIC Optical Reference Plate (blended smoothly in WebGL 3D space)
    const realPlateGeom = register(new THREE.PlaneGeometry(7.2, 7.2));
    const realPlateMat = register(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const realPlateMesh = new THREE.Mesh(realPlateGeom, realPlateMat);
    realPlateMesh.position.set(0, 0, -2.6);
    realPlateMesh.renderOrder = -1;
    realPlateMesh.visible = false;
    scene.add(realPlateMesh);
    realPlateMeshRef.current = realPlateMesh;
    realPlateMatRef.current = realPlateMat;

    // 4D Spacetime Metric Grid
    const gridObj = createSpacetimeGrid(
      targetId === 'm87jet' ? 2.6 : targetId === 'smacs0723' ? 1.9 : 1.15
    );
    const gridMedGeom = new THREE.PlaneGeometry(24, 24, 48, 48);
    gridMedGeom.rotateX(-Math.PI / 2);
    const gridLowGeom = new THREE.PlaneGeometry(24, 24, 20, 20);
    gridLowGeom.rotateX(-Math.PI / 2);
    registerAdaptiveMesh(gridObj.mesh, gridObj.mesh.geometry, gridMedGeom, gridLowGeom);
    register(gridObj.material);
    scene.add(gridObj.mesh);

    const animatedShaders: THREE.ShaderMaterial[] = [gridObj.material];
    let updateTargetScene: (t4d: number, lambda: number) => void = () => {};

    // =========================================================================
    // ENHANCED TARGET-SPECIFIC HIGH-DETAIL 3D + 4D ASTROPHYSICS SCENES
    // =========================================================================
    if (
      targetId === 'lhs475b_target' ||
      targetId === 'k218b_target' ||
      targetId === 'trappist1e_target' ||
      targetId === 'gliese12b_target' ||
      targetId === 'wasp39b_target' ||
      targetId === 'wasp96b'
    ) {
      const isRocky = targetId === 'lhs475b_target';
      const isHycean = targetId === 'k218b_target';
      const isTrappist = targetId === 'trappist1e_target';
      const isGliese = targetId === 'gliese12b_target';
      const isHotGas = targetId === 'wasp39b_target' || targetId === 'wasp96b';

      camera.position.set(0.9, 1.5, 7.2);
      controls.target.set(0, 0, 0);

      // Host Star with turbulent convective photosphere & coronal flare prominences
      const starColor = isHotGas ? '#ffd58c' : isGliese ? '#ff914d' : isTrappist ? '#ef4444' : '#ff5238';
      const starRadius = isHotGas ? 2.15 : isTrappist ? 1.38 : 1.65;
      const starMat = register(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uStarColor: { value: new THREE.Color(starColor) },
            uLambda: { value: 2.0 },
          },
          vertexShader: `
            varying vec3 vNormal;
            varying vec3 vPos;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              vPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vNormal;
            varying vec3 vPos;
            uniform float uTime;
            uniform vec3 uStarColor;
            uniform float uLambda;
            float hash(vec3 p) {
              p = fract(p * 0.3183099 + 0.1);
              p *= 17.0;
              return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
            }
            float noise(vec3 x) {
              vec3 i = floor(x);
              vec3 f = fract(x);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                    mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                    mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
            }
            void main() {
              float gran = noise(vPos * 4.6 + vec3(uTime * 0.35, -uTime * 0.25, uTime * 0.15));
              float flare = noise(vPos * 9.0 - vec3(uTime * 0.55));
              float spots = smoothstep(0.64, 0.86, noise(vPos * 2.1 - vec3(uTime * 0.12)));
              vec3 hot = mix(uStarColor * 0.68, vec3(1.0, 0.96, 0.85), gran * 0.75 + flare * 0.25);
              hot = mix(hot, uStarColor * 0.24, spots * 0.68);
              float limb = pow(max(0.14, abs(vNormal.z)), 0.45);
              gl_FragColor = vec4(hot * (0.88 + 0.65 * limb), 1.0);
            }
          `,
        })
      );
      animatedShaders.push(starMat);

      const hostStarHigh = new THREE.SphereGeometry(starRadius, 48, 48);
      const hostStar = new THREE.Mesh(hostStarHigh, starMat);
      registerAdaptiveMesh(
        hostStar,
        hostStarHigh,
        new THREE.SphereGeometry(starRadius, 28, 24),
        new THREE.SphereGeometry(starRadius, 16, 12)
      );
      hostStar.position.set(-2.6, 0.25, -4.6);
      scene.add(hostStar);
      raycastTargets.push(hostStar);

      const coronaMat = register(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: starColor,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const corona = new THREE.Sprite(coronaMat);
      corona.position.copy(hostStar.position);
      corona.scale.set(starRadius * 4.8, starRadius * 4.8, 1);
      scene.add(corona);
      addSpikeStar(hostStar.position.x, hostStar.position.y, hostStar.position.z + 0.1, starRadius * 5.0, 0xffd28a);

      const starLight = new THREE.PointLight(starColor, 16, 42, 1.25);
      starLight.position.copy(hostStar.position);
      scene.add(starLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
      rimLight.position.set(4, 3, 4);
      scene.add(rimLight);

      const planetGroup = new THREE.Group();
      scene.add(planetGroup);

      const texMode = isRocky
        ? 'rocky'
        : isHycean
        ? 'hycean'
        : isTrappist
        ? 'trappist'
        : isGliese
        ? 'gliese'
        : 'hotgas';
      const texSet = createPlanetTextures(texMode);
      register(texSet.map);
      register(texSet.bumpMap);
      register(texSet.roughnessMap);
      if (texSet.emissiveMap) register(texSet.emissiveMap);

      const planetRadius = isHotGas ? 1.65 : isHycean ? 1.42 : 1.2;
      const planetMat = register(
        new THREE.MeshStandardMaterial({
          map: texSet.map,
          bumpMap: texSet.bumpMap,
          bumpScale: isRocky ? 0.045 : isTrappist ? 0.032 : 0.015,
          roughnessMap: texSet.roughnessMap,
          roughness: isHycean ? 0.42 : isRocky ? 0.8 : 0.6,
          metalness: isHycean ? 0.18 : 0.06,
          emissiveMap: texSet.emissiveMap,
          emissive: new THREE.Color(isRocky ? '#ff6b1a' : isHotGas ? '#ff7c24' : '#06202e'),
          emissiveIntensity: isRocky ? 1.15 : isHotGas ? 0.55 : 0.2,
        })
      );
      const planetHigh = new THREE.SphereGeometry(planetRadius, 64, 48);
      const planetMesh = new THREE.Mesh(planetHigh, planetMat);
      registerAdaptiveMesh(
        planetMesh,
        planetHigh,
        new THREE.SphereGeometry(planetRadius, 32, 24),
        new THREE.SphereGeometry(planetRadius, 18, 14)
      );
      planetGroup.add(planetMesh);
      raycastTargets.push(planetMesh);

      // Separate counter-rotating volumetric Cloud Deck sphere for atmospheric worlds
      let cloudMesh: THREE.Mesh | null = null;
      if (isHycean || isTrappist || isGliese) {
        const cTex = register(
          createCloudLayerTexture(
            isHycean ? 218 : isTrappist ? 314 : 412,
            isGliese ? 'rgba(255, 236, 196, 0.55)' : 'rgba(224, 247, 255, 0.58)'
          )
        );
        const cMat = register(
          new THREE.MeshStandardMaterial({
            map: cTex,
            transparent: true,
            opacity: isGliese ? 0.82 : 0.65,
            roughness: 0.72,
            depthWrite: false,
          })
        );
        const cHigh = new THREE.SphereGeometry(planetRadius * 1.022, 48, 36);
        cloudMesh = new THREE.Mesh(cHigh, cMat);
        registerAdaptiveMesh(
          cloudMesh,
          cHigh,
          new THREE.SphereGeometry(planetRadius * 1.022, 28, 20),
          new THREE.SphereGeometry(planetRadius * 1.022, 16, 12)
        );
        planetGroup.add(cloudMesh);
      }

      // Multi-layered Atmospheric Transmission Rim Halo
      const atmoColor = isHycean
        ? '#2dd4bf'
        : isTrappist
        ? '#38bdf8'
        : isGliese
        ? '#f59e0b'
        : isHotGas
        ? '#fb923c'
        : '#f97316';
      const atmoMat = register(createAtmosphereShader(atmoColor, isRocky ? 0.55 : 1.45));
      animatedShaders.push(atmoMat);
      const atmoHigh = new THREE.SphereGeometry(planetRadius * 1.115, 48, 48);
      const atmoMesh = new THREE.Mesh(atmoHigh, atmoMat);
      registerAdaptiveMesh(
        atmoMesh,
        atmoHigh,
        new THREE.SphereGeometry(planetRadius * 1.115, 28, 24),
        new THREE.SphereGeometry(planetRadius * 1.115, 16, 12)
      );
      planetGroup.add(atmoMesh);

      // Escaping photochemical exosphere stream for Hot Saturns WASP-39b / WASP-96b
      let escapeTail: THREE.Points | null = null;
      if (isHotGas) {
        const tailCount = 720;
        const tPos = new Float32Array(tailCount * 3);
        const tCol = new Float32Array(tailCount * 3);
        const r = createPRNG(39);
        for (let i = 0; i < tailCount; i++) {
          const d = Math.pow(r(), 1.35) * 4.8;
          const spread = 0.32 + d * 0.48;
          tPos[i * 3] = 0.75 + d;
          tPos[i * 3 + 1] = (r() - 0.5) * spread;
          tPos[i * 3 + 2] = 0.55 + d * 0.85 + (r() - 0.5) * spread;
          const c = new THREE.Color().lerpColors(
            new THREE.Color('#fdba74'),
            new THREE.Color('#38bdf8'),
            Math.min(1, d / 4.2)
          );
          tCol[i * 3] = c.r;
          tCol[i * 3 + 1] = c.g;
          tCol[i * 3 + 2] = c.b;
        }
        const tg = register(new THREE.BufferGeometry());
        tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
        tg.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
        registerAdaptivePoints(tg, tailCount);
        const tm = register(
          new THREE.PointsMaterial({
            size: 0.16,
            map: glowTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.56,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        escapeTail = new THREE.Points(tg, tm);
        planetGroup.add(escapeTail);
      }

      const orbitRadius = 4.95;
      const orbitPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        orbitPts.push(
          new THREE.Vector3(
            hostStar.position.x + Math.cos(a) * orbitRadius,
            hostStar.position.y - 0.15,
            hostStar.position.z + Math.sin(a) * orbitRadius
          )
        );
      }
      const orbitGeom = register(new THREE.BufferGeometry().setFromPoints(orbitPts));
      const orbitMat = register(new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 }));
      scene.add(new THREE.LineLoop(orbitGeom, orbitMat));

      // Orbiting sibling worlds in TRAPPIST-1 compact resonant system
      const siblings: Array<{ mesh: THREE.Mesh; r: number; speed: number; phase0: number }> = [];
      if (isTrappist) {
        const sibSpecs = [
          { r: 2.3, rad: 0.22, col: '#fca5a5', speed: 1.55, phase0: 0.6 },
          { r: 3.1, rad: 0.26, col: '#fdba74', speed: 1.15, phase0: 2.2 },
          { r: 3.9, rad: 0.19, col: '#93c5fd', speed: 0.85, phase0: 4.1 },
        ];
        sibSpecs.forEach((sp) => {
          const sm = new THREE.Mesh(
            register(new THREE.SphereGeometry(sp.rad, 24, 20)),
            register(new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.65 }))
          );
          scene.add(sm);
          raycastTargets.push(sm);
          siblings.push({ mesh: sm, r: sp.r, speed: sp.speed, phase0: sp.phase0 });
        });
      }

      updateTargetScene = (t4d, lambda) => {
        const phase = 1.05 + Math.sin(t4d * 0.55) * 0.42;
        planetGroup.position.set(
          hostStar.position.x + Math.cos(phase) * orbitRadius,
          hostStar.position.y - 0.08,
          hostStar.position.z + Math.sin(phase) * orbitRadius
        );
        planetMesh.rotation.y = isRocky ? -phase + Math.PI * 0.5 : t4d * 0.25;
        if (cloudMesh) {
          cloudMesh.rotation.y = t4d * 0.34;
        }
        if (escapeTail) {
          escapeTail.rotation.z = Math.sin(t4d * 0.8) * 0.04;
        }
        siblings.forEach((sb) => {
          const ang = sb.phase0 + t4d * sb.speed;
          sb.mesh.position.set(
            hostStar.position.x + Math.cos(ang) * sb.r,
            hostStar.position.y - 0.12,
            hostStar.position.z + Math.sin(ang) * sb.r
          );
        });
        planetMat.emissiveIntensity = (isRocky ? 0.95 : 0.2) + Math.min(0.65, (lambda - 0.6) / 28.0);
        gridObj.material.uniforms.uWellCenter.value.copy(hostStar.position);
        gridObj.material.uniforms.uWellCenter2.value.copy(planetGroup.position);
        gridObj.material.uniforms.uStrength2.value = 0.65;
      };
    } else if (targetId === 'jupiter_aurora') {
      camera.position.set(0.5, 1.9, 6.6);
      const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
      sunLight.position.set(-7, 3, 5);
      scene.add(sunLight);

      const jupGroup = new THREE.Group();
      scene.add(jupGroup);

      const jTex = createPlanetTextures('jupiter');
      register(jTex.map);
      register(jTex.bumpMap);
      register(jTex.roughnessMap);

      const jMat = register(
        new THREE.MeshStandardMaterial({
          map: jTex.map,
          bumpMap: jTex.bumpMap,
          bumpScale: 0.018,
          roughness: 0.45,
          metalness: 0.06,
        })
      );
      const jHigh = new THREE.SphereGeometry(1.75, 64, 48);
      const jMesh = new THREE.Mesh(jHigh, jMat);
      registerAdaptiveMesh(
        jMesh,
        jHigh,
        new THREE.SphereGeometry(1.75, 32, 24),
        new THREE.SphereGeometry(1.75, 18, 14)
      );
      jMesh.scale.set(1, 0.935, 1);
      jupGroup.add(jMesh);
      raycastTargets.push(jMesh);

      // Subtle methane high-altitude haze rim
      const jHazeMat = register(createAtmosphereShader('#38bdf8', 0.65));
      animatedShaders.push(jHazeMat);
      const jHaze = new THREE.Mesh(register(new THREE.SphereGeometry(1.83, 40, 32)), jHazeMat);
      jHaze.scale.set(1, 0.935, 1);
      jupGroup.add(jHaze);

      // Gossamer & Main Planetary Ring System
      const ringGeom = new THREE.RingGeometry(2.15, 3.25, 96);
      ringGeom.rotateX(Math.PI / 2);
      const ringMedGeom = new THREE.RingGeometry(2.15, 3.25, 48);
      ringMedGeom.rotateX(Math.PI / 2);
      const ringLowGeom = new THREE.RingGeometry(2.15, 3.25, 24);
      ringLowGeom.rotateX(Math.PI / 2);
      const ringMat = register(
        new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uLambda: { value: 2.12 } },
          vertexShader: `
            varying vec3 vPos;
            void main() {
              vPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vPos;
            uniform float uTime;
            uniform float uLambda;
            void main() {
              float r = length(vPos.xz);
              float band = sin((r - 2.15) * 32.0) * 0.5 + 0.5;
              float fade = smoothstep(2.15, 2.32, r) * (1.0 - smoothstep(2.9, 3.25, r));
              vec3 col = mix(vec3(0.88, 0.74, 0.56), vec3(0.95, 0.48, 0.25), clamp((uLambda - 2.0) / 10.0, 0.0, 0.7));
              gl_FragColor = vec4(col, fade * (0.16 + band * 0.16));
            }
          `,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      animatedShaders.push(ringMat);
      const ring = new THREE.Mesh(ringGeom, ringMat);
      registerAdaptiveMesh(ring, ringGeom, ringMedGeom, ringLowGeom);
      ring.rotation.z = 0.06;
      jupGroup.add(ring);

      // Layered North & South Glowing Polar H3+ Auroral Curtains
      const createAuroraCurtain = (yPos: number, radiusTop: number, radiusBot: number, height: number) => {
        const aGeom = register(new THREE.CylinderGeometry(radiusTop, radiusBot, height, 64, 1, true));
        const aMat = register(
          new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uLambda: { value: 2.12 } },
            vertexShader: `
              varying vec2 vUv;
              uniform float uTime;
              void main() {
                vUv = uv;
                vec3 p = position;
                p.x += sin(uv.x * 18.84 + uTime * 2.4) * 0.045;
                p.z += cos(uv.x * 12.56 - uTime * 1.9) * 0.045;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
              }
            `,
            fragmentShader: `
              varying vec2 vUv;
              uniform float uTime;
              uniform float uLambda;
              void main() {
                float curtain = sin(vUv.x * 37.69 + uTime * 3.4) * 0.5 + 0.5;
                float vert = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
                vec3 auroraCol = mix(vec3(0.18, 0.96, 0.85), vec3(0.45, 0.58, 1.0), curtain);
                gl_FragColor = vec4(auroraCol * 1.7, vert * (0.48 + curtain * 0.5));
              }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        animatedShaders.push(aMat);
        const mesh = new THREE.Mesh(aGeom, aMat);
        mesh.position.y = yPos;
        return mesh;
      };
      jupGroup.add(createAuroraCurtain(1.56, 0.66, 0.48, 0.36));
      jupGroup.add(createAuroraCurtain(1.62, 0.42, 0.32, 0.24));
      jupGroup.add(createAuroraCurtain(-1.56, 0.48, 0.66, 0.36));

      // Galilean Moons: Io & Europa
      const ioMesh = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.15, 24, 24)),
        register(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, emissive: 0x7c3e08, emissiveIntensity: 0.4 }))
      );
      const europaMesh = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.13, 24, 24)),
        register(new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.32 }))
      );
      jupGroup.add(ioMesh, europaMesh);
      raycastTargets.push(ioMesh, europaMesh);
      const ioSpike = addSpikeStar(3.3, 0.1, 0, 0.85, 0xffe49e);

      jupGroup.rotation.x = 0.14;
      jupGroup.rotation.z = -0.05;

      updateTargetScene = (t4d) => {
        jMesh.rotation.y = t4d * 0.35;
        const ioAngle = t4d * 0.85;
        const euAngle = t4d * 0.45 + 2.1;
        ioMesh.position.set(Math.cos(ioAngle) * 3.45, 0.05, Math.sin(ioAngle) * 3.45);
        europaMesh.position.set(Math.cos(euAngle) * 4.25, -0.08, Math.sin(euAngle) * 4.25);
        ioMesh.getWorldPosition(_vecA);
        ioSpike.position.copy(_vecA);
      };
    } else if (targetId === 'carina' || targetId === 'pillars') {
      const isPillars = targetId === 'pillars';
      camera.position.set(0, 0.7, 7.6);

      const nebulaGroup = new THREE.Group();
      scene.add(nebulaGroup);

      // Luminous Ionized H-II / O-III Cavity Backdrop Skywall (provides signature JWST color contrast!)
      const skywallMat = register(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uLambda: { value: 4.4 },
            uIsPillars: { value: isPillars ? 1.0 : 0.0 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec2 vUv;
            uniform float uTime;
            uniform float uLambda;
            uniform float uIsPillars;
            float n2(vec2 p) {
              return sin(p.x * 4.0 + sin(p.y * 3.2 + uTime * 0.18)) * 0.5 + 0.5;
            }
            void main() {
              float wisp = n2(vUv * 3.5) * 0.6 + n2(vUv * 8.0 + 1.7) * 0.4;
              float miri = smoothstep(4.0, 16.0, uLambda);
              vec3 topCol = mix(vec3(0.06, 0.32, 0.56), vec3(0.05, 0.24, 0.42), uIsPillars);
              vec3 botCol = mix(vec3(0.52, 0.24, 0.08), vec3(0.18, 0.32, 0.36), uIsPillars);
              vec3 col = mix(botCol, topCol, smoothstep(0.2, 0.85, vUv.y));
              col = mix(col, vec3(0.32, 0.08, 0.28), miri * 0.6);
              float radialFade = 1.0 - smoothstep(0.25, 0.55, length(vUv - 0.5));
              gl_FragColor = vec4(col * (0.45 + wisp * 0.55), radialFade * 0.75);
            }
          `,
          transparent: true,
          depthWrite: false,
        })
      );
      animatedShaders.push(skywallMat);
      const skywall = new THREE.Mesh(register(new THREE.PlaneGeometry(18, 11)), skywallMat);
      skywall.position.set(0, 0.4, -3.4);
      nebulaGroup.add(skywall);

      // Multi-tiered sculptural FBM molecular dust ridges & pillars
      const addNebulaForm = (
        x: number,
        y: number,
        z: number,
        rTop: number,
        rBot: number,
        h: number,
        tiltZ: number,
        seed: number
      ) => {
        const g = new THREE.CylinderGeometry(rTop, rBot, h, 42, 32, false);
        const pos = g.attributes.position;
        const r = createPRNG(seed);
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const ang = Math.atan2(vz, vx);
          const n =
            Math.sin(vy * 3.1 + ang * 3.0 + seed) * 0.21 +
            Math.cos(vy * 6.2 - ang * 2.0 + seed * 0.5) * 0.12 +
            (r() - 0.5) * 0.04;
          const capFade = 1.0 - Math.pow(Math.abs(vy) / (h * 0.5), 3.0) * 0.3;
          pos.setXYZ(i, vx * (1 + n * capFade), vy, vz * (1 + n * capFade));
        }
        g.computeVertexNormals();

        const gMed = new THREE.CylinderGeometry(rTop, rBot, h, 22, 16, false);
        const gLow = new THREE.CylinderGeometry(rTop, rBot, h, 12, 8, false);

        const mat = register(
          new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uLambda: { value: 2.0 },
              uTintCore: { value: new THREE.Color(isPillars ? '#2c1712' : '#3d1e10') },
              uTintRim: { value: new THREE.Color(isPillars ? '#e3a23b' : '#fb923c') },
              uTintGas: { value: new THREE.Color(isPillars ? '#2fdbc4' : '#38bdf8') },
            },
            vertexShader: `
              varying vec3 vNormal;
              varying vec3 vWorldPos;
              varying vec3 vLocalPos;
              void main() {
                vLocalPos = position;
                vNormal = normalize(normalMatrix * normal);
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `,
            fragmentShader: `
              varying vec3 vNormal;
              varying vec3 vWorldPos;
              varying vec3 vLocalPos;
              uniform float uTime;
              uniform float uLambda;
              uniform vec3 uTintCore;
              uniform vec3 uTintRim;
              uniform vec3 uTintGas;
              void main() {
                vec3 viewDir = normalize(cameraPosition - vWorldPos);
                float fresnel = pow(1.0 - clamp(abs(dot(viewDir, vNormal)), 0.0, 1.0), 1.65);
                float ridgeNoise = sin(vLocalPos.y * 5.0 + vLocalPos.x * 3.6 + uTime * 0.28) * 0.5 + 0.5;
                float miriPenetrate = smoothstep(3.5, 16.0, uLambda);
                vec3 col = mix(uTintCore, uTintRim * (0.95 + ridgeNoise * 0.55), fresnel);
                col = mix(col, vec3(0.95, 0.35, 0.58) * (0.65 + 0.35 * ridgeNoise), miriPenetrate * 0.58);
                col += uTintGas * pow(fresnel, 2.8) * (1.0 - miriPenetrate * 0.45) * 0.9;
                float alpha = mix(0.97, 0.55, miriPenetrate);
                gl_FragColor = vec4(col, alpha);
              }
            `,
            transparent: true,
          })
        );
        animatedShaders.push(mat);
        const mesh = new THREE.Mesh(g, mat);
        registerAdaptiveMesh(mesh, g, gMed, gLow);
        mesh.position.set(x, y, z);
        mesh.rotation.z = tiltZ;
        nebulaGroup.add(mesh);
        raycastTargets.push(mesh);
      };

      if (isPillars) {
        // 3 Primary Elephant-Trunk Pillars + 4 secondary evaporative fingerlets
        addNebulaForm(-1.65, -0.15, 0.2, 0.42, 0.96, 4.7, -0.22, 101);
        addNebulaForm(-1.25, 1.45, 0.25, 0.16, 0.36, 1.6, -0.35, 104);
        addNebulaForm(-0.08, -0.65, -0.1, 0.38, 0.82, 3.7, -0.18, 202);
        addNebulaForm(0.28, 0.55, 0.05, 0.14, 0.3, 1.35, 0.08, 205);
        addNebulaForm(1.38, -1.15, 0.15, 0.32, 0.72, 2.8, -0.26, 303);
        addNebulaForm(2.2, -1.65, -0.2, 0.24, 0.56, 2.1, -0.15, 309);
      } else {
        // Carina Cosmic Cliffs multi-ridge wall
        addNebulaForm(-2.55, -1.35, 0.15, 0.72, 1.35, 3.3, -0.42, 401);
        addNebulaForm(-1.35, -1.1, -0.1, 0.88, 1.5, 3.7, -0.22, 407);
        addNebulaForm(-0.05, -0.9, 0.05, 0.95, 1.68, 4.1, 0.12, 502);
        addNebulaForm(1.25, -1.15, -0.15, 0.82, 1.42, 3.5, 0.24, 509);
        addNebulaForm(2.5, -1.4, 0.2, 0.68, 1.32, 3.0, 0.38, 603);
      }

      // Volumetric Evaporating Gas Cloud Particles
      const cloudCount = 2100;
      const cPos = new Float32Array(cloudCount * 3);
      const cCol = new Float32Array(cloudCount * 3);
      const cr = createPRNG(isPillars ? 888 : 999);
      for (let i = 0; i < cloudCount; i++) {
        const px = (cr() - 0.5) * 9.0;
        const py = (cr() - 0.5) * 5.2 + (isPillars ? 0.1 : 0.35);
        const pz = (cr() - 0.5) * 3.0;
        cPos[i * 3] = px;
        cPos[i * 3 + 1] = py;
        cPos[i * 3 + 2] = pz;
        const col = new THREE.Color(
          py > 0.45 ? (isPillars ? '#38bdf8' : '#2fdbc4') : cr() > 0.4 ? '#f59e0b' : '#fb7185'
        );
        cCol[i * 3] = col.r;
        cCol[i * 3 + 1] = col.g;
        cCol[i * 3 + 2] = col.b;
      }
      const cg = register(new THREE.BufferGeometry());
      cg.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
      cg.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
      registerAdaptivePoints(cg, cloudCount);
      const cm = register(
        new THREE.PointsMaterial({
          size: 0.44,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const gasClouds = new THREE.Points(cg, cm);
      nebulaGroup.add(gasClouds);

      // Young hot O-type stars & embedded crimson protostars inside pillar tips
      const youngStars = [
        { x: -1.35, y: 1.75, z: 0.55, s: 1.85, c: 0xffe6a3 },
        { x: 1.45, y: 1.9, z: -0.45, s: 1.55, c: 0xbae6fd },
        { x: -0.1, y: 0.85, z: 0.4, s: 1.15, c: 0xfdba74 },
        { x: 2.35, y: 1.0, z: 0.2, s: 1.05, c: 0xfef08a },
        { x: -1.6, y: 1.95, z: 0.3, s: 0.85, c: 0xfb7185 }, // embedded protostar knot
      ];
      youngStars.forEach((st) => addSpikeStar(st.x, st.y, st.z, st.s, st.c));

      // Twin Herbig-Haro Bipolar Protostellar Jets
      const jetGeom = register(new THREE.CylinderGeometry(0.02, 0.14, 2.6, 16, 1, true));
      const jetMat = register(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const hhJet = new THREE.Mesh(jetGeom, jetMat);
      hhJet.position.set(isPillars ? -1.45 : 0.15, isPillars ? 1.75 : 0.95, 0.3);
      hhJet.rotation.z = -0.62;
      nebulaGroup.add(hhJet);

      updateTargetScene = (t4d, lambda) => {
        nebulaGroup.rotation.y = Math.sin(t4d * 0.22) * 0.14;
        gasClouds.rotation.y = t4d * 0.032;
        jetMat.opacity = 0.38 + 0.28 * Math.sin(t4d * 3.0) + Math.min(0.25, lambda / 40.0);
      };
    } else if (targetId === 'smacs0723') {
      camera.position.set(0, 1.35, 7.6);

      const clusterGroup = new THREE.Group();
      scene.add(clusterGroup);

      // Procedural Spiral & Elliptical 3D Disk Galaxies (replacing flat blobs!)
      const addDiskGalaxy = (
        x: number,
        y: number,
        z: number,
        radius: number,
        coreHex: string,
        armHex: string,
        tiltX: number,
        tiltY: number,
        spiralArms: number
      ) => {
        const g = register(new THREE.PlaneGeometry(radius * 2, radius * 2));
        const m = register(
          new THREE.ShaderMaterial({
            uniforms: {
              uCore: { value: new THREE.Color(coreHex) },
              uArm: { value: new THREE.Color(armHex) },
              uArms: { value: spiralArms },
              uTime: { value: 0 },
              uLambda: { value: 3.56 },
            },
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv * 2.0 - 1.0;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              varying vec2 vUv;
              uniform vec3 uCore;
              uniform vec3 uArm;
              uniform float uArms;
              uniform float uTime;
              uniform float uLambda;
              void main() {
                float r = length(vUv);
                if (r > 1.0) discard;
                float ang = atan(vUv.y, vUv.x);
                float bulge = exp(-r * 4.5);
                float spiral = uArms > 0.5
                  ? pow(0.5 + 0.5 * sin(ang * uArms - log(max(r, 0.04)) * 5.2 + uTime * 0.2), 2.2)
                  : 0.45;
                float disk = exp(-r * 2.4) * (0.35 + spiral * 0.85);
                vec3 col = mix(uArm, uCore, clamp(bulge * 1.4, 0.0, 1.0));
                float irBoost = 1.0 + clamp(uLambda / 20.0, 0.0, 0.45);
                gl_FragColor = vec4(col * irBoost * 1.35, clamp((bulge + disk) * (1.0 - smoothstep(0.7, 1.0, r)), 0.0, 0.95));
              }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        animatedShaders.push(m);
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(x, y, z);
        mesh.rotation.set(tiltX, tiltY, 0);
        clusterGroup.add(mesh);
        raycastTargets.push(mesh);
      };

      // Central Giant cD Elliptical Cluster Galaxies
      addDiskGalaxy(0, 0.15, 0, 1.45, '#fff5d6', '#fcd34d', 0.2, 0.1, 0);
      addDiskGalaxy(-1.15, -0.35, 0.4, 0.85, '#fef3c7', '#fbbf24', -0.4, 0.3, 2);
      addDiskGalaxy(1.3, 0.55, -0.35, 0.92, '#fffbeb', '#38bdf8', 0.5, -0.4, 2);
      addSpikeStar(0, 0.15, 0.22, 2.5, 0xfff0c2);
      addSpikeStar(2.45, -1.15, -0.55, 1.35, 0xbae6fd);

      // Sharper Concentric Warped Einstein Gravitational Lensing Arcs
      const lensingArcConfigs = [
        { r: 1.52, start: 0.22, len: 1.25, col: '#fb7185', tilt: 0.18 },
        { r: 1.92, start: 2.9, len: 1.42, col: '#f59e0b', tilt: -0.22 },
        { r: 2.32, start: 1.32, len: 1.02, col: '#38bdf8', tilt: 0.1 },
        { r: 2.68, start: 4.5, len: 1.18, col: '#e879f9', tilt: -0.15 },
        { r: 1.72, start: 3.9, len: 0.72, col: '#fbbf24', tilt: 0.14 },
      ];
      lensingArcConfigs.forEach((arc) => {
        const g = register(new THREE.RingGeometry(arc.r - 0.055, arc.r + 0.055, 72, 1, arc.start, arc.len));
        const m = register(
          new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uColor: { value: new THREE.Color(arc.col) },
              uLambda: { value: 3.56 },
            },
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              varying vec2 vUv;
              uniform float uTime;
              uniform vec3 uColor;
              uniform float uLambda;
              void main() {
                float knot = 0.72 + 0.28 * sin(vUv.x * 18.0 - uTime * 1.5);
                float redshiftBoost = 0.85 + clamp(uLambda / 18.0, 0.0, 0.7);
                gl_FragColor = vec4(uColor * knot * redshiftBoost * 1.45, 0.88);
              }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        animatedShaders.push(m);
        const mesh = new THREE.Mesh(g, m);
        mesh.rotation.x = arc.tilt;
        mesh.rotation.y = arc.tilt * 0.6;
        clusterGroup.add(mesh);
      });

      // High-Redshift Deep Field 3D Galaxies
      const dfRand = createPRNG(723);
      for (let i = 0; i < 36; i++) {
        const angle = dfRand() * Math.PI * 2;
        const dist = 1.2 + dfRand() * 3.8;
        const gz = -2.8 + dfRand() * 3.8;
        const col = dfRand() > 0.52 ? '#fb7185' : dfRand() > 0.25 ? '#fbbf24' : '#38bdf8';
        addDiskGalaxy(
          Math.cos(angle) * dist,
          Math.sin(angle) * dist * 0.72,
          gz,
          0.26 + dfRand() * 0.38,
          '#ffffff',
          col,
          (dfRand() - 0.5) * 1.6,
          (dfRand() - 0.5) * 1.6,
          dfRand() > 0.4 ? 2 : 0
        );
      }

      updateTargetScene = (t4d) => {
        clusterGroup.rotation.y = Math.sin(t4d * 0.18) * 0.24;
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else if (targetId === 'halley_target') {
      camera.position.set(1.2, 1.4, 6.2);
      const sunDirLight = new THREE.DirectionalLight(0xfff4dc, 2.8);
      sunDirLight.position.set(-7, 2, 4);
      scene.add(sunDirLight);

      const halleyHandle = createComet3DModel('halley', '#67e8f9', 0.92);
      halleyHandle.group.rotation.z = -0.35;
      scene.add(halleyHandle.group);
      raycastTargets.push(halleyHandle.group);

      // Register all meshes/materials inside comet group for clean disposal
      halleyHandle.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) register(mesh.geometry);
        if (mesh.material && !Array.isArray(mesh.material)) register(mesh.material);
      });

      const sunMock = new THREE.Vector3(-12, 1.5, 4);
      const cometOrigin = new THREE.Vector3(0, 0, 0);
      halleyHandle.updateAntiSolarTails(sunMock, cometOrigin, 11);

      addSpikeStar(-2.2, 1.4, -3.5, 1.8, 0xffe4a8);

      updateTargetScene = (t4d, lambda) => {
        halleyHandle.group.rotation.y = t4d * 0.14;
        const pulse = 1 + 0.08 * Math.sin(t4d * 2.2);
        halleyHandle.comaGlow.scale.setScalar(pulse * (1.0 + Math.min(0.4, lambda / 25)));
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else if (targetId === 'voyager1_target') {
      camera.position.set(1.4, 1.15, 5.1);
      const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.2);
      keyLight.position.set(-5, 3, 6);
      scene.add(keyLight);

      const voyager = createVoyager3DModel(1.15, false);
      voyager.rotation.set(0.18, -0.4, 0.08);
      scene.add(voyager);
      raycastTargets.push(voyager);

      voyager.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) register(mesh.geometry);
        if (mesh.material && !Array.isArray(mesh.material)) register(mesh.material);
      });

      // Interstellar Heliopause bow shock arc behind probe
      const bowGeo = register(new THREE.SphereGeometry(5.8, 32, 24, 0, Math.PI * 1.1, 0.35, Math.PI - 0.7));
      const bowMat = register(
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          wireframe: true,
          transparent: true,
          opacity: 0.14,
        })
      );
      const bowMesh = new THREE.Mesh(bowGeo, bowMat);
      bowMesh.position.set(-1.6, 0, -2.5);
      bowMesh.rotation.y = 0.6;
      scene.add(bowMesh);

      updateTargetScene = (t4d) => {
        voyager.rotation.y = -0.4 + Math.sin(t4d * 0.35) * 0.25;
        voyager.rotation.z = 0.08 + Math.cos(t4d * 0.25) * 0.06;
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else if (targetId === 'saturn_target') {
      camera.position.set(0.8, 1.75, 6.2);
      const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.7);
      sunLight.position.set(-7, 3.5, 5);
      scene.add(sunLight);

      const satTex = createPlanetTextures('jupiter');
      register(satTex.map);
      register(satTex.bumpMap);
      register(satTex.roughnessMap);

      const saturn = createSaturnModel(1.38, satTex.map);
      scene.add(saturn);
      raycastTargets.push(saturn);

      saturn.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) register(mesh.geometry);
        if (mesh.material && !Array.isArray(mesh.material)) register(mesh.material);
      });

      // Orbiting moon Titan
      const titanMesh = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.24, 24, 20)),
        register(new THREE.MeshStandardMaterial({ color: '#e6a84c', roughness: 0.65 }))
      );
      scene.add(titanMesh);
      raycastTargets.push(titanMesh);

      updateTargetScene = (t4d) => {
        saturn.rotation.y = t4d * 0.18;
        const ang = t4d * 0.65;
        titanMesh.position.set(Math.cos(ang) * 3.85, Math.sin(ang) * 0.45, Math.sin(ang) * 3.85);
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else if (targetId === 'orion_m42_target') {
      camera.position.set(0.5, 1.0, 6.5);
      const orionGroup = new THREE.Group();
      scene.add(orionGroup);

      // Trapezium young massive star cluster at center
      const trapPositions: [number, number, number, number][] = [
        [0, 0.2, 0.2, 2.4],
        [-0.55, 0.45, 0.15, 1.65],
        [0.48, -0.25, 0.25, 1.55],
        [-0.25, -0.45, -0.1, 1.35],
      ];
      trapPositions.forEach(([x, y, z, sc]) => addSpikeStar(x, y, z, sc, 0xb8e6ff));

      const pCount = 2600;
      const pPos = new Float32Array(pCount * 3);
      const pCol = new Float32Array(pCount * 3);
      const rand = createPRNG(4242);
      const c1 = new THREE.Color('#ec4899');
      const c2 = new THREE.Color('#38bdf8');
      const c3 = new THREE.Color('#fbbf24');
      const tmpC = new THREE.Color();
      for (let i = 0; i < pCount; i++) {
        const ang = rand() * Math.PI * 2;
        const rad = Math.pow(rand(), 0.72) * 3.9;
        pPos[i * 3] = Math.cos(ang) * rad + (rand() - 0.5) * 0.9;
        pPos[i * 3 + 1] = Math.sin(ang) * rad * 0.65 + (rand() - 0.5) * 0.9;
        pPos[i * 3 + 2] = (rand() - 0.5) * 2.6;
        tmpC.copy(rand() > 0.45 ? c1 : rand() > 0.25 ? c2 : c3);
        pCol[i * 3] = tmpC.r;
        pCol[i * 3 + 1] = tmpC.g;
        pCol[i * 3 + 2] = tmpC.b;
      }
      const nGeo = register(new THREE.BufferGeometry());
      nGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      nGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
      registerAdaptivePoints(nGeo, pCount);
      const nMat = register(
        new THREE.PointsMaterial({
          size: 0.26,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const nebPts = new THREE.Points(nGeo, nMat);
      orionGroup.add(nebPts);
      raycastTargets.push(nebPts);

      updateTargetScene = (t4d) => {
        orionGroup.rotation.y = Math.sin(t4d * 0.22) * 0.28;
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else if (targetId === 'milkyway_core_target') {
      camera.position.set(1.2, 3.8, 6.2);
      const mwHaloMat = register(
        new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.25 } },
          vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'void main(){ discard; }',
          transparent: true,
        })
      );
      const mw = createMilkyWayBarredSpiral(mwHaloMat, { x: 108.8, y: 0, z: 0 });
      mw.scale.setScalar(0.014);
      mw.rotation.x = 0.22;
      mw.rotation.z = 0.08;
      scene.add(mw);
      raycastTargets.push(mw);

      mw.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) register(mesh.geometry);
        if (mesh.material && !Array.isArray(mesh.material)) register(mesh.material);
      });

      updateTargetScene = (t4d) => {
        mw.rotation.y = t4d * 0.08;
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else {
      // M87* RELATIVISTIC JET CORE
      camera.position.set(1.15, 1.7, 7.2);
      const bhGroup = new THREE.Group();
      scene.add(bhGroup);

      const horizon = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.88, 48, 48)),
        register(new THREE.MeshBasicMaterial({ color: 0x000000 }))
      );
      bhGroup.add(horizon);
      raycastTargets.push(horizon);

      // Sharp asymmetric EHT-style photon ring
      const photonRingMat = register(createAtmosphereShader('#ffb038', 2.25));
      animatedShaders.push(photonRingMat);
      const photonRing = new THREE.Mesh(register(new THREE.SphereGeometry(0.97, 48, 48)), photonRingMat);
      bhGroup.add(photonRing);

      // Relativistic Doppler-Beamed Accretion Disk
      const diskGeom = register(new THREE.RingGeometry(1.04, 3.1, 128, 4));
      diskGeom.rotateX(Math.PI / 2);
      const diskMat = register(
        new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uLambda: { value: 5.6 } },
          vertexShader: `
            varying vec3 vPos;
            void main() {
              vPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vPos;
            uniform float uTime;
            uniform float uLambda;
            void main() {
              float r = length(vPos.xz);
              float ang = atan(vPos.z, vPos.x);
              float swirl = sin(ang * 5.0 - uTime * 4.0 + r * 6.5) * 0.5 + 0.5;
              float bands = sin(r * 20.0 - uTime * 2.2) * 0.5 + 0.5;
              float doppler = 0.62 + 0.65 * cos(ang + 0.85);
              float fade = smoothstep(1.04, 1.26, r) * (1.0 - smoothstep(2.45, 3.1, r));
              vec3 hot = mix(vec3(0.96, 0.26, 0.06), vec3(1.0, 0.9, 0.48), swirl * 0.6 + bands * 0.4);
              gl_FragColor = vec4(hot * doppler * 1.48, fade * (0.58 + swirl * 0.4));
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      animatedShaders.push(diskMat);
      const disk = new THREE.Mesh(diskGeom, diskMat);
      disk.rotation.x = 0.36;
      disk.rotation.z = -0.35;
      bhGroup.add(disk);
      raycastTargets.push(disk);

      // Collimated Helical Synchrotron Relativistic Jet + HST-1 Shock Knots
      const jetAxis = new THREE.Group();
      jetAxis.rotation.z = -0.68;
      jetAxis.rotation.x = 0.25;
      bhGroup.add(jetAxis);

      const jetConeGeom = register(new THREE.CylinderGeometry(0.48, 0.055, 6.4, 32, 24, true));
      jetConeGeom.translate(0, 3.2, 0);
      const jetConeMat = register(
        new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uLambda: { value: 5.6 } },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec2 vUv;
            uniform float uTime;
            uniform float uLambda;
            void main() {
              float helix = sin(vUv.x * 18.84 - vUv.y * 14.0 + uTime * 5.2) * 0.5 + 0.5;
              float knots = smoothstep(0.42, 0.96, sin(vUv.y * 24.0 - uTime * 6.8) * 0.5 + 0.5);
              float fade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
              vec3 jetCol = mix(vec3(0.22, 0.76, 0.98), vec3(0.66, 0.34, 0.98), vUv.y);
              jetCol = mix(jetCol, vec3(1.0, 1.0, 1.0), knots * (1.0 - vUv.y) * 0.65);
              gl_FragColor = vec4(jetCol * 1.5, fade * (0.3 + helix * 0.35 + knots * 0.34));
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      animatedShaders.push(jetConeMat);
      const mainJet = new THREE.Mesh(jetConeGeom, jetConeMat);
      jetAxis.add(mainJet);
      raycastTargets.push(mainJet);

      const counterJet = new THREE.Mesh(jetConeGeom, jetConeMat);
      counterJet.rotation.z = Math.PI;
      counterJet.scale.set(0.65, 0.55, 0.65);
      jetAxis.add(counterJet);

      addSpikeStar(0, 0, 0.1, 1.65, 0xffd08a);

      updateTargetScene = () => {
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    }

    // Canonical camera presets for 3D-to-Target & Real-Time Position changes
    const baseCameraPos = camera.position.clone();
    const baseTargetPos = controls.target.clone();
    let isCameraTransitioning = !compact;
    let lastOpticalViewMode = stateRef.current.opticalViewMode;
    let lastTransitionSeq = stateRef.current.transitionSeq;
    let lastVantageSeq = stateRef.current.vantageSeq;
    let lastPanSeq = stateRef.current.panNudge?.seq ?? 0;

    const getVantageGoal = (
      vantage: CameraVantage,
      optMode: 'ORBITAL' | 'HIGH_MAG',
      outPos: THREE.Vector3,
      outTarget: THREE.Vector3
    ): number => {
      outTarget.copy(baseTargetPos);
      const dist = baseCameraPos.length();
      if (vantage === 'FRONT') {
        outPos.set(0, 0.35, dist * (optMode === 'HIGH_MAG' ? 0.84 : 1.75));
        return optMode === 'HIGH_MAG' ? 35 : 50;
      }
      if (vantage === 'SIDE') {
        outPos.set(dist * 1.15, 0.9, 0.4);
        return 42;
      }
      if (vantage === 'POLAR') {
        outPos.set(0.2, dist * 1.18, 0.85);
        return 44;
      }
      if (vantage === 'CLOSE') {
        outPos.copy(baseCameraPos).multiplyScalar(0.62);
        return 30;
      }
      const scale = optMode === 'HIGH_MAG' ? 0.86 : 1.92;
      outPos.copy(baseCameraPos).multiplyScalar(scale);
      return optMode === 'HIGH_MAG' ? 35 : 52;
    };

    if (!compact && stateRef.current.opticalViewMode === 'HIGH_MAG') {
      camera.position.copy(baseCameraPos).multiplyScalar(1.85);
      camera.fov = 52;
      camera.updateProjectionMatrix();
    } else if (stateRef.current.opticalViewMode === 'ORBITAL') {
      camera.position.copy(baseCameraPos).multiplyScalar(1.92);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      isCameraTransitioning = false;
    }

    const handleControlStart = () => {
      isCameraTransitioning = false;
    };
    controls.addEventListener('start', handleControlStart);

    // Real-time click/double-click to reposition boresight target onto any feature in 3D space
    const raycaster = new THREE.Raycaster();
    const handleDoubleClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(raycastTargets, true);
      if (hits.length > 0) {
        _camGoalTarget.copy(hits[0].point);
        _vecB.copy(camera.position).sub(controls.target).multiplyScalar(0.82);
        _camGoalPos.copy(_camGoalTarget).add(_vecB);
        isCameraTransitioning = true;
      }
    };
    renderer.domElement.addEventListener('dblclick', handleDoubleClick);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      vpWidth = Math.max(entry.contentRect.width, 160);
      vpHeight = Math.max(entry.contentRect.height, 120);
      camera.aspect = vpWidth / vpHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(vpWidth, vpHeight, false);
    });
    ro.observe(container);

    // Performance Monitor & Automatic LOD Downsampling Controller (60 FPS target)
    const LOD_TIERS: LODLevel[] = ['ULTRA', 'HIGH', 'BALANCED', 'ECO'];
    let activeLod: LODLevel = isSoftwareGl ? 'HIGH' : 'ULTRA';
    let appliedLod: LODLevel | null = null;
    let consecutiveDropWindows = 0;
    let consecutiveRecoveryWindows = 0;

    const getLodConfig = (lod: LODLevel) => {
      if (lod === 'ULTRA') {
        return { pixelRatio: isSoftwareGl ? 1.0 : Math.min(nativeDpr, 2), particleRatio: 1.0 };
      }
      if (lod === 'HIGH') {
        return { pixelRatio: isSoftwareGl ? 1.0 : Math.min(nativeDpr, 1.35), particleRatio: 0.72 };
      }
      if (lod === 'BALANCED') {
        return { pixelRatio: 1.0, particleRatio: 0.45 };
      }
      return { pixelRatio: 0.75, particleRatio: 0.22 };
    };

    const applyLod = (lod: LODLevel) => {
      if (appliedLod === lod) return;
      appliedLod = lod;
      const cfg = getLodConfig(lod);
      renderer.setPixelRatio(cfg.pixelRatio);
      renderer.setSize(vpWidth, vpHeight, false);

      for (let i = 0; i < adaptiveMeshes.length; i++) {
        const entry = adaptiveMeshes[i];
        entry.mesh.geometry =
          lod === 'ULTRA' || lod === 'HIGH'
            ? entry.high
            : lod === 'BALANCED'
            ? entry.med
            : entry.low;
      }

      for (let i = 0; i < adaptivePoints.length; i++) {
        const p = adaptivePoints[i];
        p.geom.setDrawRange(0, Math.max(16, Math.floor(p.maxCount * cfg.particleRatio)));
      }
    };

    applyLod(activeLod);

    let animId = 0;
    let internal4DT = stateRef.current.timePhase;
    let lastNow = performance.now();
    let perfWindowStart = lastNow;
    let perfFrames = 0;
    let droppedFrames = 0;
    const frameTimesWindow: number[] = [];
    let emaFps = 60;
    let targetGoalFov = stateRef.current.opticalViewMode === 'HIGH_MAG' ? 35 : 52;
    let lastCamEmit = lastNow;

    const animate = (now: number) => {
      const frameMs = now - lastNow;
      const dt = Math.min(frameMs / 1000, 0.1);
      lastNow = now;

      if (frameMs > 18.2 && perfFrames > 0) {
        droppedFrames++;
      }
      frameTimesWindow.push(frameMs);

      const s = stateRef.current;
      if (s.isPlaying4D) {
        internal4DT += dt * s.timeRate4D;
      } else {
        internal4DT = s.timePhase;
      }

      const desiredLod = s.lodMode === 'AUTO' ? activeLod : s.lodMode;
      applyLod(desiredLod);

      // Handle explicit real-time pan/reposition nudges
      if (s.panNudge && s.panNudge.seq !== lastPanSeq) {
        lastPanSeq = s.panNudge.seq;
        isCameraTransitioning = false;
        _camFwd.subVectors(controls.target, camera.position).normalize();
        _camRight.crossVectors(_camFwd, camera.up).normalize();
        _camUp.crossVectors(_camRight, _camFwd).normalize();

        _vecA
          .set(0, 0, 0)
          .addScaledVector(_camRight, s.panNudge.dx)
          .addScaledVector(_camUp, s.panNudge.dy)
          .addScaledVector(_camFwd, s.panNudge.dz);
        camera.position.add(_vecA);
        // Pan target on lateral/vertical nudges, preserve distance ratio on dolly
        controls.target.addScaledVector(_camRight, s.panNudge.dx).addScaledVector(_camUp, s.panNudge.dy);
      }

      // 3D-to-Target & Vantage preset camera transitions
      if (
        s.opticalViewMode !== lastOpticalViewMode ||
        s.transitionSeq !== lastTransitionSeq ||
        s.vantageSeq !== lastVantageSeq
      ) {
        const vantageChanged = s.vantageSeq !== lastVantageSeq;
        lastOpticalViewMode = s.opticalViewMode;
        lastTransitionSeq = s.transitionSeq;
        lastVantageSeq = s.vantageSeq;
        targetGoalFov = getVantageGoal(
          vantageChanged ? s.cameraVantage : s.cameraVantage || 'DEFAULT',
          s.opticalViewMode,
          _camGoalPos,
          _camGoalTarget
        );
        isCameraTransitioning = true;
      }

      if (isCameraTransitioning) {
        const lambdaCam = 4.0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambdaCam, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambdaCam, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambdaCam, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambdaCam, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambdaCam, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambdaCam, dt);

        const nextFov = THREE.MathUtils.damp(camera.fov, targetGoalFov, lambdaCam, dt);
        if (Math.abs(nextFov - camera.fov) > 0.02) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }

        if (
          camera.position.distanceTo(_camGoalPos) < 0.04 &&
          controls.target.distanceTo(_camGoalTarget) < 0.04 &&
          Math.abs(camera.fov - targetGoalFov) < 0.1
        ) {
          isCameraTransitioning = false;
        }
      }

      spikeGroup.visible = s.showSpikes;
      gridObj.mesh.visible = s.showSpacetimeGrid && desiredLod !== 'ECO';

      if (realPlateMat.map && s.realImageBlend > 0.01) {
        realPlateMesh.visible = true;
        realPlateMat.opacity = Math.min(1, Math.max(0, s.realImageBlend));
        realPlateMesh.quaternion.copy(camera.quaternion);
      } else {
        realPlateMesh.visible = false;
      }

      for (let i = 0; i < animatedShaders.length; i++) {
        const sh = animatedShaders[i];
        if (sh.uniforms.uTime) sh.uniforms.uTime.value = internal4DT;
        if (sh.uniforms.uLambda) sh.uniforms.uLambda.value = s.wavelengthUm;
      }

      updateTargetScene(internal4DT, s.wavelengthUm);
      controls.update();
      renderer.render(scene, camera);

      // Emit real-time camera position coordinates at ~5 Hz
      if (camMoveCallbackRef.current && now - lastCamEmit >= 200) {
        lastCamEmit = now;
        camMoveCallbackRef.current({
          x: Number(camera.position.x.toFixed(2)),
          y: Number(camera.position.y.toFixed(2)),
          z: Number(camera.position.z.toFixed(2)),
          dist: Number(camera.position.distanceTo(controls.target).toFixed(2)),
        });
      }

      // Performance Monitor: evaluate rolling FPS & frame-time budget (~450 ms window)
      perfFrames++;
      const elapsedMs = now - perfWindowStart;
      if (elapsedMs >= 450) {
        const instantFps = (perfFrames * 1000) / elapsedMs;
        emaFps = emaFps * 0.35 + instantFps * 0.65;
        const avgFrameMs = elapsedMs / Math.max(perfFrames, 1);

        frameTimesWindow.sort((a, b) => a - b);
        const p95Idx = Math.min(frameTimesWindow.length - 1, Math.floor(frameTimesWindow.length * 0.95));
        const p95Ms = frameTimesWindow[p95Idx] || avgFrameMs;
        frameTimesWindow.length = 0;

        if (s.lodMode === 'AUTO') {
          if (emaFps < 55 || p95Ms > 24) {
            consecutiveDropWindows++;
            consecutiveRecoveryWindows = 0;
            if (consecutiveDropWindows >= 2 || emaFps < 40) {
              const idx = LOD_TIERS.indexOf(activeLod);
              if (idx < LOD_TIERS.length - 1) {
                activeLod = LOD_TIERS[idx + 1];
                applyLod(activeLod);
              }
              consecutiveDropWindows = 0;
            }
          } else if (emaFps >= 58.5 && p95Ms < 18.5) {
            consecutiveRecoveryWindows++;
            consecutiveDropWindows = 0;
            if (consecutiveRecoveryWindows >= 6) {
              const minIdx = isSoftwareGl ? 1 : 0;
              const idx = LOD_TIERS.indexOf(activeLod);
              if (idx > minIdx) {
                activeLod = LOD_TIERS[idx - 1];
                applyLod(activeLod);
              }
              consecutiveRecoveryWindows = 0;
            }
          } else {
            consecutiveDropWindows = 0;
            consecutiveRecoveryWindows = 0;
          }
        }

        const effectiveLod = s.lodMode === 'AUTO' ? activeLod : s.lodMode;
        const cfg = getLodConfig(effectiveLod);
        if (perfCallbackRef.current) {
          perfCallbackRef.current({
            fps: Math.round(emaFps),
            frameTimeMs: Number(avgFrameMs.toFixed(1)),
            p95FrameTimeMs: Number(p95Ms.toFixed(1)),
            droppedFrames,
            lodLevel: effectiveLod,
            pixelRatio: Number(cfg.pixelRatio.toFixed(2)),
            particleRatio: cfg.particleRatio,
            autoDownsampled: s.lodMode === 'AUTO' && effectiveLod !== (isSoftwareGl ? 'HIGH' : 'ULTRA'),
          });
        }

        perfFrames = 0;
        perfWindowStart = now;
      }

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('dblclick', handleDoubleClick);
      controls.dispose();
      if (realPlateTexRef.current) {
        realPlateTexRef.current.dispose();
        realPlateTexRef.current = null;
      }
      realPlateMeshRef.current = null;
      realPlateMatRef.current = null;
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [targetId, compact]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#020409] ${className}`}>
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {showMicroshutters && (
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-30"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="jwst-microshutters" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#2fdbc4" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#jwst-microshutters)" />
        </svg>
      )}

      {showGuider && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative w-14 h-14 border border-signal/70 rounded-sm">
            <div className="absolute top-1/2 -left-4 w-3 h-px bg-signal/80" />
            <div className="absolute top-1/2 -right-4 w-3 h-px bg-signal/80" />
            <div className="absolute -top-4 left-1/2 w-px h-3 bg-signal/80" />
            <div className="absolute -bottom-4 left-1/2 w-px h-3 bg-signal/80" />
            <span className="absolute -top-4 left-0 text-[9px] font-mono text-signal whitespace-nowrap">
              FGS LOCK · 0.0008&Prime; RMS
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
