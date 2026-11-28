import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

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
  | 'jupiter_aurora';

export interface JWST4DViewportProps {
  targetId: string;
  wavelengthUm: number; // 0.6 to 28.0 microns (4th-D spectral slice)
  timePhase: number; // Normalized or continuous 4D temporal coordinate
  isPlaying4D: boolean;
  timeRate4D: number;
  showSpacetimeGrid: boolean;
  showSpikes: boolean;
  showMicroshutters: boolean;
  showGuider: boolean;
  compact?: boolean;
  className?: string;
}

// Pre-allocated scratch helpers (zero per-frame allocations)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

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

// Deterministic seeded pseudo-random for consistent procedural textures & starfields
function createPRNG(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Procedural planetary/surface CanvasTexture generator
function createPlanetTexture(mode: 'rocky' | 'hycean' | 'trappist' | 'gliese' | 'hotgas' | 'jupiter'): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = createPRNG(mode.length * 9173 + 42);

  if (mode === 'rocky') {
    // LHS 475 b: tidally locked basaltic crust + incandescent substellar magma fissures
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, '#11131a');
    grad.addColorStop(0.32, '#2a2220');
    grad.addColorStop(0.5, '#6a2c17');
    grad.addColorStop(0.68, '#28201e');
    grad.addColorStop(1.0, '#11131a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Basaltic craters & highland regolith
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(18, 16, 22, 0.45)' : 'rgba(110, 88, 76, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing magma fractures concentrated around the substellar hemisphere (x ~ w * 0.5)
    for (let i = 0; i < 95; i++) {
      const cx = w * 0.5 + (rand() - 0.5) * (w * 0.36);
      const cy = h * 0.15 + rand() * (h * 0.7);
      ctx.strokeStyle = rand() > 0.35 ? 'rgba(255, 118, 36, 0.72)' : 'rgba(255, 210, 95, 0.85)';
      ctx.lineWidth = 0.8 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let px = cx;
      let py = cy;
      for (let s = 0; s < 5; s++) {
        px += (rand() - 0.5) * 26;
        py += (rand() - 0.5) * 18;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (mode === 'hycean') {
    // K2-18 b: Deep global sapphire ocean + turbulent pale-cyan & mint H2/CH4 storms
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#092e4e');
    bg.addColorStop(0.3, '#0e4c73');
    bg.addColorStop(0.5, '#0a6585');
    bg.addColorStop(0.7, '#0e4c73');
    bg.addColorStop(1, '#07243f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Zonal atmospheric cloud jets & cyclonic eddies
    for (let i = 0; i < 60; i++) {
      const y = rand() * h;
      const bandH = 3 + rand() * 14;
      ctx.fillStyle = rand() > 0.4
        ? `rgba(110, 231, 219, ${0.08 + rand() * 0.16})`
        : `rgba(220, 250, 255, ${0.06 + rand() * 0.14})`;
      ctx.fillRect(0, y, w, bandH);
    }

    for (let i = 0; i < 28; i++) {
      const x = rand() * w;
      const y = 20 + rand() * (h - 40);
      const rx = 14 + rand() * 34;
      const ry = 5 + rand() * 11;
      const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
      g.addColorStop(0, 'rgba(226, 252, 255, 0.55)');
      g.addColorStop(0.5, 'rgba(56, 189, 248, 0.25)');
      g.addColorStop(1, 'rgba(12, 74, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'trappist') {
    // TRAPPIST-1 e: Eyeball habitable world — icy terminator/nightside, warm open sea + ochre archipelagos
    ctx.fillStyle = '#cbe4f7'; // outer glacial ring
    ctx.fillRect(0, 0, w, h);

    // Substellar open ocean eye centered at (w/2, h/2)
    const eye = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, w * 0.32);
    eye.addColorStop(0.0, '#0b5b8a');
    eye.addColorStop(0.55, '#12739e');
    eye.addColorStop(0.75, '#7dd3fc');
    eye.addColorStop(0.92, '#d9ecfb');
    eye.addColorStop(1.0, '#9ebbd6');
    ctx.fillStyle = eye;
    ctx.fillRect(0, 0, w, h);

    // Rocky volcanic islands & greenish-ochre continental shelves along the ocean margin
    for (let i = 0; i < 48; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 25 + rand() * 115;
      const x = w * 0.5 + Math.cos(angle) * dist;
      const y = h * 0.5 + Math.sin(angle) * dist * 0.68;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(130, 108, 78, 0.72)' : 'rgba(67, 133, 99, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + rand() * 14, 3 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swirls of white water-vapor clouds
    for (let i = 0; i < 42; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + rand() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 14 + rand() * 32, 3 + rand() * 7, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'gliese') {
    // Gliese 12 b: Temperate ~315 K amber/jade banded cloud shroud
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#4d5d6d');
    bg.addColorStop(0.25, '#a8845c');
    bg.addColorStop(0.5, '#d6b482');
    bg.addColorStop(0.75, '#9d7651');
    bg.addColorStop(1, '#475569');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 65; i++) {
      const y = rand() * h;
      ctx.fillStyle = rand() > 0.5
        ? `rgba(253, 230, 184, ${0.12 + rand() * 0.22})`
        : `rgba(94, 179, 168, ${0.08 + rand() * 0.14})`;
      ctx.fillRect(0, y, w, 2 + rand() * 8);
    }
  } else if (mode === 'hotgas') {
    // WASP-39b / WASP-96b: Hot puffy Saturn/Jupiter with incandescent sulfur-ochre & cobalt atmospheric super-rotation jets
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(0.2, '#8b4513');
    bg.addColorStop(0.45, '#e89d47');
    bg.addColorStop(0.55, '#f6c87a');
    bg.addColorStop(0.8, '#854d1b');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 85; i++) {
      const y = rand() * h;
      ctx.fillStyle = rand() > 0.45
        ? `rgba(255, 226, 155, ${0.1 + rand() * 0.2})`
        : `rgba(62, 138, 194, ${0.12 + rand() * 0.2})`;
      ctx.fillRect(0, y, w, 2 + rand() * 7);
    }

    // Chevron wave instabilities
    for (let i = 0; i < 24; i++) {
      const x = rand() * w;
      const y = h * 0.25 + rand() * h * 0.5;
      ctx.fillStyle = 'rgba(255, 165, 80, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, 18 + rand() * 25, 4 + rand() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Jupiter: Classic cream/ochre/rust belts, festoons, and the Great Red Spot
    const bands = [
      { pos: 0.0, col: '#5c5852' },
      { pos: 0.14, col: '#9e8c78' },
      { pos: 0.24, col: '#e8d7bd' },
      { pos: 0.34, col: '#b3663f' },
      { pos: 0.44, col: '#f2e4cb' },
      { pos: 0.52, col: '#d8b78e' },
      { pos: 0.62, col: '#a85334' },
      { pos: 0.74, col: '#ead9be' },
      { pos: 0.86, col: '#8d7b6b' },
      { pos: 1.0, col: '#4a4c54' },
    ];
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bands.forEach((b) => bg.addColorStop(b.pos, b.col));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fine turbulent stripes & vortices
    for (let i = 0; i < 110; i++) {
      const y = rand() * h;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 245, 224, 0.16)' : 'rgba(92, 42, 24, 0.14)';
      ctx.fillRect(0, y, w, 1 + rand() * 4);
    }
    // Great Red Spot at ~22 deg South (y ~ 0.63 * h)
    const grsX = w * 0.58;
    const grsY = h * 0.63;
    const grs = ctx.createRadialGradient(grsX, grsY, 3, grsX, grsY, 28);
    grs.addColorStop(0, '#d9532f');
    grs.addColorStop(0.55, '#b83c24');
    grs.addColorStop(0.85, '#f0d8b6');
    grs.addColorStop(1, 'rgba(168, 83, 52, 0)');
    ctx.fillStyle = grs;
    ctx.beginPath();
    ctx.ellipse(grsX, grsY, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Soft radial glow sprite texture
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

// JWST signature 6-spike hexagonal PSF flare sprite texture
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

  // 3 primary axes (6 spikes at 60 deg intervals) + horizontal secondary strut pair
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

  // Faint horizontal secondary-mirror strut spikes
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

// Atmosphere Rim Fresnel ShaderMaterial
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
        float rim = pow(1.0 - clamp(abs(dot(viewDir, vNormal)), 0.0, 1.0), 2.8);
        // Subtle atmospheric shimmer & wavelength response
        float shimmer = 0.92 + 0.08 * sin(uTime * 1.8 + vWorldPos.y * 3.0);
        vec3 irShift = mix(uColor, vec3(1.0, 0.55, 0.25), clamp((uLambda - 4.0) / 20.0, 0.0, 0.65));
        gl_FragColor = vec4(irShift * (1.15 * shimmer), clamp(rim * uIntensity, 0.0, 0.95));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

// Animated 4D Spacetime Gravitational Metric Grid Shader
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
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Live uniform refs so slider/scrub updates happen smoothly without tearing down WebGL context
  const stateRef = useRef({
    wavelengthUm,
    timePhase,
    isPlaying4D,
    timeRate4D,
    showSpacetimeGrid,
    showSpikes,
  });
  stateRef.current = {
    wavelengthUm,
    timePhase,
    isPlaying4D,
    timeRate4D,
    showSpacetimeGrid,
    showSpikes,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 640, 200);
    const height = Math.max(container.clientHeight || 360, 140);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const isSoftwareGl = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020409');

    // PMREM procedural studio environment for rich metallic/ice/silicate highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 250);
    camera.position.set(0, 2.2, 8.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.6;
    controls.maxDistance = 24;
    controls.enablePan = !compact;

    // Collect disposables
    const disposables: Array<{ dispose: () => void }> = [];
    const register = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Base ambient + directional key lighting
    const ambient = new THREE.AmbientLight(0x28354d, 0.75);
    scene.add(ambient);

    const spikeTex = register(createJWSTSpikeTexture());
    const glowTex = register(createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(110,190,255,0.35)'));

    // Background deep-sky starfield with subtle diffraction spikes on bright foreground stars
    const bgRand = createPRNG(1337 + targetId.length * 79);
    const starCount = 1100;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 38 + bgRand() * 48;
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
    const bgStarMat = register(
      new THREE.PointsMaterial({
        size: 0.28,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    scene.add(new THREE.Points(bgStarGeom, bgStarMat));

    // Diffraction spike sprites group (toggled by showSpikes)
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

    // 4D Spacetime Metric Grid
    const gridObj = createSpacetimeGrid(
      targetId === 'm87jet' ? 2.6 : targetId === 'smacs0723' ? 1.9 : 1.15
    );
    register(gridObj.mesh.geometry);
    register(gridObj.material);
    scene.add(gridObj.mesh);

    // Shader materials updated per frame
    const animatedShaders: THREE.ShaderMaterial[] = [gridObj.material];
    let updateTargetScene: (t4d: number, lambda: number) => void = () => {};

    // =========================================================================
    // TARGET-SPECIFIC HIGH-DETAIL 3D + 4D ASTROPHYSICS SCENES
    // =========================================================================
    if (
      targetId === 'lhs475b_target' ||
      targetId === 'k218b_target' ||
      targetId === 'trappist1e_target' ||
      targetId === 'gliese12b_target' ||
      targetId === 'wasp39b_target' ||
      targetId === 'wasp96b'
    ) {
      // EXOPLANET TRANSIT & SPECTROSCOPY SCENE
      const isRocky = targetId === 'lhs475b_target';
      const isHycean = targetId === 'k218b_target';
      const isTrappist = targetId === 'trappist1e_target';
      const isGliese = targetId === 'gliese12b_target';
      const isHotGas = targetId === 'wasp39b_target' || targetId === 'wasp96b';

      camera.position.set(0.8, 1.6, 7.6);
      controls.target.set(0, 0, 0);

      // Host Star (background-left / transited star)
      const starColor = isHotGas ? '#ffd58c' : isGliese ? '#ff914d' : '#ff5238';
      const starRadius = isHotGas ? 2.1 : 1.65;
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
              float gran = noise(vPos * 3.8 + vec3(uTime * 0.35, -uTime * 0.25, uTime * 0.15));
              float spots = smoothstep(0.66, 0.85, noise(vPos * 1.9 - vec3(uTime * 0.12)));
              vec3 hot = mix(uStarColor * 0.72, vec3(1.0, 0.96, 0.85), gran);
              hot = mix(hot, uStarColor * 0.28, spots * 0.65);
              float limb = pow(max(0.15, abs(vNormal.z)), 0.45);
              gl_FragColor = vec4(hot * (0.85 + 0.6 * limb), 1.0);
            }
          `,
        })
      );
      animatedShaders.push(starMat);

      const hostStar = new THREE.Mesh(register(new THREE.SphereGeometry(starRadius, 48, 48)), starMat);
      hostStar.position.set(-2.5, 0.25, -4.5);
      scene.add(hostStar);

      // Corona Glow Sprite & 6-Spike Star Flare
      const coronaMat = register(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: starColor,
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const corona = new THREE.Sprite(coronaMat);
      corona.position.copy(hostStar.position);
      corona.scale.set(starRadius * 4.4, starRadius * 4.4, 1);
      scene.add(corona);
      addSpikeStar(hostStar.position.x, hostStar.position.y, hostStar.position.z + 0.1, starRadius * 4.8, 0xffd28a);

      // Stellar Light Illuminating Exoplanet
      const starLight = new THREE.PointLight(starColor, 14, 40, 1.3);
      starLight.position.copy(hostStar.position);
      scene.add(starLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
      rimLight.position.set(4, 3, 4);
      scene.add(rimLight);

      // Exoplanet Composite Group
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
      const pTex = register(createPlanetTexture(texMode));

      const planetRadius = isHotGas ? 1.62 : isHycean ? 1.38 : 1.16;
      const planetMat = register(
        new THREE.MeshStandardMaterial({
          map: pTex,
          roughness: isHycean ? 0.28 : isRocky ? 0.76 : 0.55,
          metalness: isHycean ? 0.15 : 0.05,
          emissive: new THREE.Color(isRocky ? '#5e1d08' : isHotGas ? '#3d1904' : '#041a24'),
          emissiveIntensity: isRocky ? 0.55 : 0.22,
        })
      );
      const planetMesh = new THREE.Mesh(register(new THREE.SphereGeometry(planetRadius, 64, 48)), planetMat);
      planetGroup.add(planetMesh);

      // Atmospheric Transmission Ring (glowing rim probed during JWST transit!)
      const atmoColor = isHycean
        ? '#2dd4bf'
        : isTrappist
        ? '#38bdf8'
        : isGliese
        ? '#f59e0b'
        : isHotGas
        ? '#fb923c'
        : '#f97316';
      const atmoMat = register(createAtmosphereShader(atmoColor, isRocky ? 0.55 : 1.35));
      animatedShaders.push(atmoMat);
      const atmoMesh = new THREE.Mesh(register(new THREE.SphereGeometry(planetRadius * 1.11, 48, 48)), atmoMat);
      planetGroup.add(atmoMesh);

      // Puffy escaping exosphere comet-like tail for WASP-39b / WASP-96b
      let escapeTail: THREE.Points | null = null;
      if (isHotGas) {
        const tailCount = 450;
        const tPos = new Float32Array(tailCount * 3);
        const r = createPRNG(39);
        for (let i = 0; i < tailCount; i++) {
          const d = r() * 3.8;
          const spread = 0.4 + d * 0.45;
          tPos[i * 3] = 0.8 + d;
          tPos[i * 3 + 1] = (r() - 0.5) * spread;
          tPos[i * 3 + 2] = 0.6 + d * 0.85 + (r() - 0.5) * spread;
        }
        const tg = register(new THREE.BufferGeometry());
        tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
        const tm = register(
          new THREE.PointsMaterial({
            color: '#fb923c',
            size: 0.14,
            map: glowTex,
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        escapeTail = new THREE.Points(tg, tm);
        planetGroup.add(escapeTail);
      }

      // Orbit path ring around host star
      const orbitRadius = 4.9;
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

      // Background sibling stars / planets for TRAPPIST-1 system
      if (isTrappist) {
        addSpikeStar(3.2, 1.5, -6.5, 0.9, 0x7dd3fc);
        addSpikeStar(-4.5, -1.6, -5.8, 0.75, 0xfca5a5);
      }

      updateTargetScene = (t4d, lambda) => {
        // 4D Orbital Transit progression across host star line-of-sight
        const phase = 1.05 + Math.sin(t4d * 0.55) * 0.42;
        planetGroup.position.set(
          hostStar.position.x + Math.cos(phase) * orbitRadius,
          hostStar.position.y - 0.08,
          hostStar.position.z + Math.sin(phase) * orbitRadius
        );
        planetMesh.rotation.y = t4d * 0.25;
        if (escapeTail) {
          escapeTail.rotation.z = Math.sin(t4d * 0.8) * 0.04;
        }
        // Spectral highlight shift with wavelength
        planetMat.emissiveIntensity = (isRocky ? 0.45 : 0.18) + Math.min(0.65, (lambda - 0.6) / 28.0);
        gridObj.material.uniforms.uWellCenter.value.copy(hostStar.position);
        gridObj.material.uniforms.uWellCenter2.value.copy(planetGroup.position);
        gridObj.material.uniforms.uStrength2.value = 0.65;
      };
    } else if (targetId === 'jupiter_aurora') {
      // JUPITER POLAR AURORAS & RINGS
      camera.position.set(0.4, 2.0, 6.8);
      const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
      sunLight.position.set(-7, 3, 5);
      scene.add(sunLight);

      const jupGroup = new THREE.Group();
      scene.add(jupGroup);

      const jTex = register(createPlanetTexture('jupiter'));
      const jMat = register(
        new THREE.MeshStandardMaterial({
          map: jTex,
          roughness: 0.48,
          metalness: 0.05,
        })
      );
      const jMesh = new THREE.Mesh(register(new THREE.SphereGeometry(1.75, 64, 48)), jMat);
      // Slight oblateness of gas giant
      jMesh.scale.set(1, 0.935, 1);
      jupGroup.add(jMesh);

      // Gossamer & Main Planetary Ring System
      const ringGeom = register(new THREE.RingGeometry(2.15, 3.15, 96));
      ringGeom.rotateX(Math.PI / 2);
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
              float fade = smoothstep(2.15, 2.32, r) * (1.0 - smoothstep(2.85, 3.15, r));
              vec3 col = mix(vec3(0.85, 0.72, 0.55), vec3(0.95, 0.48, 0.25), clamp((uLambda - 2.0) / 10.0, 0.0, 0.7));
              gl_FragColor = vec4(col, fade * (0.14 + band * 0.14));
            }
          `,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      animatedShaders.push(ringMat);
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.z = 0.06;
      jupGroup.add(ring);

      // North & South Glowing Polar Auroral Ovals (H3+ infrared aurora!)
      const createAuroraCurtain = (yPos: number) => {
        const aGeom = register(new THREE.CylinderGeometry(0.62, 0.46, 0.34, 64, 1, true));
        const aMat = register(
          new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uLambda: { value: 2.12 } },
            vertexShader: `
              varying vec2 vUv;
              uniform float uTime;
              void main() {
                vUv = uv;
                vec3 p = position;
                p.x += sin(uv.x * 18.84 + uTime * 2.4) * 0.04;
                p.z += cos(uv.x * 12.56 - uTime * 1.9) * 0.04;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
              }
            `,
            fragmentShader: `
              varying vec2 vUv;
              uniform float uTime;
              uniform float uLambda;
              void main() {
                float curtain = sin(vUv.x * 37.69 + uTime * 3.2) * 0.5 + 0.5;
                float vert = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
                vec3 auroraCol = mix(vec3(0.18, 0.95, 0.85), vec3(0.45, 0.55, 1.0), curtain);
                gl_FragColor = vec4(auroraCol * 1.6, vert * (0.45 + curtain * 0.5));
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
      jupGroup.add(createAuroraCurtain(1.58));
      jupGroup.add(createAuroraCurtain(-1.58));

      // Io & Europa Moon Glints
      const ioMesh = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.14, 24, 24)),
        register(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, emissive: 0x6b3a05, emissiveIntensity: 0.35 }))
      );
      jupGroup.add(ioMesh);
      const ioSpike = addSpikeStar(3.3, 0.1, 0, 0.85, 0xffe49e);

      jupGroup.rotation.x = 0.14;
      jupGroup.rotation.z = -0.05;

      updateTargetScene = (t4d) => {
        jMesh.rotation.y = t4d * 0.35;
        const ioAngle = t4d * 0.85;
        ioMesh.position.set(Math.cos(ioAngle) * 3.45, 0.05, Math.sin(ioAngle) * 3.45);
        ioMesh.getWorldPosition(_vecA);
        ioSpike.position.copy(_vecA);
      };
    } else if (targetId === 'carina' || targetId === 'pillars') {
      // CARINA COSMIC CLIFFS OR PILLARS OF CREATION (VOLUMETRIC 3D NEBULA COLUMNS + PROPLYD JETS)
      const isPillars = targetId === 'pillars';
      camera.position.set(0, 0.8, 7.8);

      const nebulaGroup = new THREE.Group();
      scene.add(nebulaGroup);

      // Sculpted 3D Molecular Dust Columns / Mountain Cliffs with wavelength-penetration shader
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
        const g = register(new THREE.CylinderGeometry(rTop, rBot, h, 40, 32, false));
        const pos = g.attributes.position;
        const r = createPRNG(seed);
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const ang = Math.atan2(vz, vx);
          const n =
            Math.sin(vy * 2.8 + ang * 3.0 + seed) * 0.18 +
            Math.cos(vy * 5.4 - ang * 2.0) * 0.1 +
            (r() - 0.5) * 0.04;
          const capFade = 1.0 - Math.pow(Math.abs(vy) / (h * 0.5), 3.0) * 0.35;
          pos.setXYZ(i, vx * (1 + n * capFade), vy, vz * (1 + n * capFade));
        }
        g.computeVertexNormals();

        const mat = register(
          new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uLambda: { value: 2.0 },
              uTintCore: { value: new THREE.Color(isPillars ? '#3a2118' : '#4a2614') },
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
                float fresnel = pow(1.0 - clamp(abs(dot(viewDir, vNormal)), 0.0, 1.0), 1.85);
                float ridgeNoise = sin(vLocalPos.y * 4.5 + vLocalPos.x * 3.2 + uTime * 0.3) * 0.5 + 0.5;
                // MIRI mid-IR wavelengths (7-28 um) pierce opaque dust to reveal glowing PAH core filaments
                float miriPenetrate = smoothstep(3.5, 16.0, uLambda);
                vec3 col = mix(uTintCore, uTintRim * (0.9 + ridgeNoise * 0.45), fresnel);
                col = mix(col, vec3(0.95, 0.35, 0.55) * (0.65 + 0.35 * ridgeNoise), miriPenetrate * 0.55);
                col += uTintGas * pow(fresnel, 3.0) * (1.0 - miriPenetrate * 0.5) * 0.85;
                float alpha = mix(0.96, 0.58, miriPenetrate);
                gl_FragColor = vec4(col, alpha);
              }
            `,
            transparent: true,
          })
        );
        animatedShaders.push(mat);
        const mesh = new THREE.Mesh(g, mat);
        mesh.position.set(x, y, z);
        mesh.rotation.z = tiltZ;
        nebulaGroup.add(mesh);
      };

      if (isPillars) {
        // Three iconic M16 Pillars of Creation columns
        addNebulaForm(-1.55, -0.25, 0.2, 0.42, 0.92, 4.4, -0.22, 101);
        addNebulaForm(-0.05, -0.7, -0.1, 0.36, 0.78, 3.5, -0.18, 202);
        addNebulaForm(1.35, -1.15, 0.15, 0.32, 0.68, 2.6, -0.26, 303);
      } else {
        // Carina Nebula Cosmic Cliffs sculptural ridge wall
        addNebulaForm(-1.8, -1.25, 0.1, 0.85, 1.45, 3.4, -0.35, 401);
        addNebulaForm(0.0, -1.05, -0.15, 0.95, 1.65, 3.8, 0.12, 502);
        addNebulaForm(1.85, -1.35, 0.2, 0.72, 1.35, 3.1, 0.32, 603);
      }

      // Volumetric Ionized Gas & Star-Forming Cloud Particles (glow brighter & pierce dust across λ)
      const cloudCount = 1600;
      const cPos = new Float32Array(cloudCount * 3);
      const cCol = new Float32Array(cloudCount * 3);
      const cr = createPRNG(isPillars ? 888 : 999);
      for (let i = 0; i < cloudCount; i++) {
        const px = (cr() - 0.5) * 8.2;
        const py = (cr() - 0.5) * 4.8 + (isPillars ? 0.1 : 0.4);
        const pz = (cr() - 0.5) * 2.8;
        cPos[i * 3] = px;
        cPos[i * 3 + 1] = py;
        cPos[i * 3 + 2] = pz;
        const col = new THREE.Color(
          py > 0.4 ? (isPillars ? '#38bdf8' : '#2fdbc4') : cr() > 0.4 ? '#f59e0b' : '#ec4899'
        );
        cCol[i * 3] = col.r;
        cCol[i * 3 + 1] = col.g;
        cCol[i * 3 + 2] = col.b;
      }
      const cg = register(new THREE.BufferGeometry());
      cg.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
      cg.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
      const cm = register(
        new THREE.PointsMaterial({
          size: 0.42,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const gasClouds = new THREE.Points(cg, cm);
      nebulaGroup.add(gasClouds);

      // Embedded newborn protostars (become bright in Mid-IR!) & massive young O-stars with 6-spike JWST PSF
      const youngStars = [
        { x: -1.3, y: 1.5, z: 0.6, s: 1.7, c: 0xffe6a3 },
        { x: 1.4, y: 1.75, z: -0.4, s: 1.45, c: 0xbae6fd },
        { x: -0.1, y: 0.75, z: 0.35, s: 1.1, c: 0xfdba74 },
        { x: 2.3, y: 0.9, z: 0.2, s: 0.95, c: 0xfef08a },
      ];
      youngStars.forEach((st) => addSpikeStar(st.x, st.y, st.z, st.s, st.c));

      // Bipolar Protostellar Jet emerging from dust peak
      const jetGeom = register(new THREE.CylinderGeometry(0.02, 0.12, 2.2, 16, 1, true));
      const jetMat = register(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const hhJet = new THREE.Mesh(jetGeom, jetMat);
      hhJet.position.set(isPillars ? -1.45 : 0.15, isPillars ? 1.65 : 0.85, 0.3);
      hhJet.rotation.z = -0.62;
      nebulaGroup.add(hhJet);

      updateTargetScene = (t4d, lambda) => {
        nebulaGroup.rotation.y = Math.sin(t4d * 0.22) * 0.16;
        gasClouds.rotation.y = t4d * 0.035;
        jetMat.opacity = 0.35 + 0.3 * Math.sin(t4d * 3.0) + Math.min(0.25, lambda / 40.0);
      };
    } else if (targetId === 'smacs0723') {
      // SMACS 0723 DEEP FIELD: GALAXY CLUSTER GRAVITATIONAL LENSING + EINSTEIN ARCS
      camera.position.set(0, 1.4, 7.8);

      const clusterGroup = new THREE.Group();
      scene.add(clusterGroup);

      // Luminous central cD Cluster Galaxies
      const addEllipticalGalaxy = (x: number, y: number, z: number, scale: number, tint: string) => {
        const sp = new THREE.Sprite(
          register(
            new THREE.SpriteMaterial({
              map: glowTex,
              color: tint,
              transparent: true,
              opacity: 0.95,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          )
        );
        sp.position.set(x, y, z);
        sp.scale.set(scale * 1.45, scale, 1);
        clusterGroup.add(sp);
      };

      addEllipticalGalaxy(0, 0.15, 0, 2.4, '#fff2d0');
      addEllipticalGalaxy(-1.1, -0.35, 0.4, 1.25, '#fde68a');
      addEllipticalGalaxy(1.25, 0.5, -0.3, 1.35, '#fef3c7');
      addSpikeStar(0, 0.15, 0.2, 2.5, 0xfff0c2);
      addSpikeStar(2.4, -1.1, -0.6, 1.3, 0xbae6fd);

      // Warped Gravitational Lensing Einstein Arcs (ShaderMaterial glowing smeared background galaxies)
      const lensingArcConfigs = [
        { r: 1.55, start: 0.25, len: 1.15, col: '#fb7185', tilt: 0.18 },
        { r: 1.95, start: 2.95, len: 1.35, col: '#f59e0b', tilt: -0.22 },
        { r: 2.35, start: 1.35, len: 0.95, col: '#38bdf8', tilt: 0.1 },
        { r: 2.65, start: 4.55, len: 1.1, col: '#e879f9', tilt: -0.15 },
      ];
      lensingArcConfigs.forEach((arc) => {
        const g = register(new THREE.RingGeometry(arc.r - 0.06, arc.r + 0.06, 64, 1, arc.start, arc.len));
        const m = register(
          new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uColor: { value: new THREE.Color(arc.col) },
              uLambda: { value: 2.0 },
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
                float knot = 0.7 + 0.3 * sin(vUv.x * 16.0 - uTime * 1.5);
                // Redshift shift toward IR makes high-z arcs pop cleanly
                float redshiftBoost = 0.8 + clamp(uLambda / 18.0, 0.0, 0.7);
                gl_FragColor = vec4(uColor * knot * redshiftBoost * 1.35, 0.82);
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

      // High-Redshift Deep Field Galaxies scattered in 3D parallax depth
      const dfRand = createPRNG(723);
      for (let i = 0; i < 42; i++) {
        const angle = dfRand() * Math.PI * 2;
        const dist = 1.1 + dfRand() * 3.6;
        const gz = -2.8 + dfRand() * 3.8;
        const col = dfRand() > 0.55 ? '#fb7185' : dfRand() > 0.3 ? '#fbbf24' : '#38bdf8';
        addEllipticalGalaxy(Math.cos(angle) * dist, Math.sin(angle) * dist * 0.7, gz, 0.32 + dfRand() * 0.45, col);
      }

      updateTargetScene = (t4d) => {
        clusterGroup.rotation.y = Math.sin(t4d * 0.18) * 0.25;
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    } else {
      // M87* RELATIVISTIC JET CORE (SUPERMASSIVE BLACK HOLE + DOPPLER ACCRETION DISK + HELICAL JET)
      camera.position.set(1.2, 1.8, 7.6);
      const bhGroup = new THREE.Group();
      scene.add(bhGroup);

      // Event Horizon Shadow (6.5 Billion M☉)
      const horizon = new THREE.Mesh(
        register(new THREE.SphereGeometry(0.88, 48, 48)),
        register(new THREE.MeshBasicMaterial({ color: 0x000000 }))
      );
      bhGroup.add(horizon);

      // Photon Sphere Ring
      const photonRingMat = register(createAtmosphereShader('#ff9e2c', 1.9));
      animatedShaders.push(photonRingMat);
      const photonRing = new THREE.Mesh(register(new THREE.SphereGeometry(0.95, 48, 48)), photonRingMat);
      bhGroup.add(photonRing);

      // Relativistic Doppler-Beamed Accretion Disk Shader
      const diskGeom = register(new THREE.RingGeometry(1.05, 2.95, 128, 4));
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
              float swirl = sin(ang * 5.0 - uTime * 3.8 + r * 6.0) * 0.5 + 0.5;
              float bands = sin(r * 18.0 - uTime * 2.0) * 0.5 + 0.5;
              // Relativistic Doppler beaming (approaching side brighter)
              float doppler = 0.65 + 0.55 * cos(ang + 0.8);
              float fade = smoothstep(1.05, 1.28, r) * (1.0 - smoothstep(2.4, 2.95, r));
              vec3 hot = mix(vec3(0.95, 0.28, 0.08), vec3(1.0, 0.88, 0.45), swirl * 0.6 + bands * 0.4);
              gl_FragColor = vec4(hot * doppler * 1.4, fade * (0.55 + swirl * 0.4));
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

      // 5,000 Light-Year Helical Synchrotron Relativistic Jet
      const jetAxis = new THREE.Group();
      jetAxis.rotation.z = -0.68;
      jetAxis.rotation.x = 0.25;
      bhGroup.add(jetAxis);

      const jetConeGeom = register(new THREE.CylinderGeometry(0.45, 0.06, 6.2, 32, 24, true));
      jetConeGeom.translate(0, 3.1, 0);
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
              float knots = smoothstep(0.45, 0.95, sin(vUv.y * 22.0 - uTime * 6.5) * 0.5 + 0.5);
              float fade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
              vec3 jetCol = mix(vec3(0.22, 0.74, 0.97), vec3(0.66, 0.33, 0.97), vUv.y);
              jetCol = mix(jetCol, vec3(1.0, 1.0, 1.0), knots * (1.0 - vUv.y) * 0.6);
              gl_FragColor = vec4(jetCol * 1.45, fade * (0.28 + helix * 0.35 + knots * 0.32));
            }
          `,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      animatedShaders.push(jetConeMat);
      jetAxis.add(new THREE.Mesh(jetConeGeom, jetConeMat));

      // Counter-jet (fainter receding side)
      const counterJet = new THREE.Mesh(jetConeGeom, jetConeMat);
      counterJet.rotation.z = Math.PI;
      counterJet.scale.set(0.65, 0.55, 0.65);
      jetAxis.add(counterJet);

      addSpikeStar(0, 0, 0.1, 1.65, 0xffd08a);

      updateTargetScene = () => {
        gridObj.material.uniforms.uWellCenter.value.set(0, 0, 0);
      };
    }

    // ResizeObserver for responsive viewport resizing
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rw = Math.max(entry.contentRect.width, 160);
      const rh = Math.max(entry.contentRect.height, 120);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    });
    ro.observe(container);

    let animId = 0;
    let internal4DT = stateRef.current.timePhase;
    let lastNow = performance.now();

    const animate = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;

      const s = stateRef.current;
      if (s.isPlaying4D) {
        internal4DT += dt * s.timeRate4D;
      } else {
        internal4DT = s.timePhase;
      }

      spikeGroup.visible = s.showSpikes;
      gridObj.mesh.visible = s.showSpacetimeGrid;

      for (let i = 0; i < animatedShaders.length; i++) {
        const sh = animatedShaders[i];
        if (sh.uniforms.uTime) sh.uniforms.uTime.value = internal4DT;
        if (sh.uniforms.uLambda) sh.uniforms.uLambda.value = s.wavelengthUm;
      }

      updateTargetScene(internal4DT, s.wavelengthUm);
      controls.update();
      renderer.render(scene, camera);

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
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

      {/* Optional NIRSpec 248,000 Microshutter Array SVG Grid Overlay (zero backdrop-blur over WebGL) */}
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

      {/* Optional FGS Fine Guidance Sensor Centroid Reticle */}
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
