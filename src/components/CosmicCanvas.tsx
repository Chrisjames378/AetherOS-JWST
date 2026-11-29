import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Glasses, Minimize2, Maximize2, Sparkles } from 'lucide-react';
import { haptics } from '../utils/haptics';
import {
  createConstellationSkyOverlays,
  ConstellationOverlaysHandle,
} from './ConstellationSkyOverlays';
import {
  CelestialSpec,
  CELESTIAL_OBJECTS,
  CELESTIAL_MAP,
  CelestialCategory,
} from '../data/celestialCatalog';
import {
  computeCelestialPosition,
  generateOrbitPath,
  Vector3D,
  computeSolarGalacticState,
  SolarGalacticState,
} from '../utils/orbitalMath';
import { createJWST3DModel } from './JWSTModel';
import {
  createMilkyWayBarredSpiral,
  createVoyager3DModel,
  createComet3DModel,
  CometModelHandle,
  createSaturnModel,
  createUranusModel,
  createSimpleSpacecraftModel,
  createSolarDebrisBelts,
  createNearMissMarkerModel,
} from './SpacecraftAndComets';

interface CosmicCanvasProps {
  currentTimeMs: number;
  showOrbits: boolean;
  activeCategories: Record<CelestialCategory, boolean>;
  selectedId: string | null;
  followingId: string | null;
  onPickObject: (id: string) => void;
  onSampleFrameMs: (ms: number) => void;
  targetFlyId?: string | null;
  targetFlyNonce?: number;
  hudVisible?: boolean;
  showConstellationOverlays?: boolean;
  onToggleConstellationOverlays?: () => void;
}

// Initial Sun & Solar System location computed from real-time Milky Way kinematics
const initialGalactic = computeSolarGalacticState(Date.now());
export const SOLAR_GALACTIC_OFFSET = new THREE.Vector3(
  initialGalactic.worldPosition.x,
  initialGalactic.worldPosition.y,
  initialGalactic.worldPosition.z
);

// Asterism stick figure connections for constellations
export const CONSTELLATION_LINES: [string, string][] = [
  // 1. ORION (The Hunter) & ORION'S BELT
  ['betelgeuse', 'meissa'],
  ['meissa', 'bellatrix'],
  ['betelgeuse', 'alnitak'],
  ['bellatrix', 'mintaka'],
  ['alnitak', 'alnilam'],   // Orion's Belt
  ['alnilam', 'mintaka'],   // Orion's Belt
  ['alnitak', 'saiph'],
  ['mintaka', 'rigel'],
  ['saiph', 'rigel'],
  ['alnilam', 'm42'],       // Orion's Sword to M42

  // 2. URSA MAJOR (Big Dipper)
  ['dubhe', 'merak'],
  ['merak', 'alioth'],
  ['alioth', 'mizar'],
  ['dubhe', 'alioth'],
  ['merak', 'dubhe'],

  // 3. CASSIOPEIA
  ['schedar', 'gammacas'],

  // 4. CANIS MAJOR & WINTER TRIANGLE
  ['sirius', 'betelgeuse'],

  // 5. CYGNUS
  ['deneb', 'albireo'],

  // 6. TAURUS & PLEIADES
  ['aldebaran', 'pleiades'],

  // 7. SUMMER TRIANGLE
  ['vega', 'deneb'],
];

// --- WEBGL SHADERS FOR DARK MATTER HALOS & COSMIC FILAMENTS ---
const DarkMatterHaloShader = {
  uniforms: {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColorCore: { value: new THREE.Color('#6366f1') }, // Indigo
    uColorOuter: { value: new THREE.Color('#38bdf8') }, // Cyan
  },
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;
    uniform float uTime;

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      
      // Gravitational wave perturbation
      vec3 pos = position + normal * (sin(uTime * 1.5 + position.x * 0.03 + position.z * 0.03) * 0.4);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uIntensity;
    uniform vec3 uColorCore;
    uniform vec3 uColorOuter;

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      float fresnel = pow(1.0 - clamp(abs(dot(viewDir, vNormal)), 0.0, 1.0), 2.2);
      
      // Dynamic gravitational pulse
      float pulse = 0.85 + 0.15 * sin(uTime * 2.2 + vWorldPosition.y * 0.015);
      
      vec3 color = mix(uColorCore, uColorOuter, fresnel * pulse);
      float alpha = fresnel * 0.75 * uIntensity;
      
      gl_FragColor = vec4(color, alpha);
    }
  `,
};

const CosmicFilamentShader = {
  uniforms: {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColorStream: { value: new THREE.Color('#38bdf8') }, // Cyan
    uColorGlow: { value: new THREE.Color('#a855f7') },   // Purple
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    uniform float uTime;

    void main() {
      vUv = uv;
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPosition.xyz;
      
      // Cosmic wave wiggle along filament length
      vec3 pos = position;
      pos.x += sin(uTime * 2.0 + position.z * 0.01) * 0.6;
      pos.y += cos(uTime * 1.8 + position.x * 0.01) * 0.6;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    uniform float uTime;
    uniform float uIntensity;
    uniform vec3 uColorStream;
    uniform vec3 uColorGlow;

    void main() {
      // Flowing gravitational energy wave along filament (Uv.x)
      float wave = sin(vUv.x * 35.0 - uTime * 4.0) * 0.5 + 0.5;
      float edgeGlow = sin(vUv.y * 3.14159);
      
      vec3 color = mix(uColorGlow, uColorStream, wave);
      float alpha = edgeGlow * (0.35 + wave * 0.45) * uIntensity;

      gl_FragColor = vec4(color, alpha);
    }
  `,
};

function createDarkMatterHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(DarkMatterHaloShader.uniforms),
    vertexShader: DarkMatterHaloShader.vertexShader,
    fragmentShader: DarkMatterHaloShader.fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function createCosmicFilamentMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(CosmicFilamentShader.uniforms),
    vertexShader: CosmicFilamentShader.vertexShader,
    fragmentShader: CosmicFilamentShader.fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function createSunTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#ff4500');
  grad.addColorStop(0.2, '#ffaa00');
  grad.addColorStop(0.5, '#ffd700');
  grad.addColorStop(0.8, '#ff8c00');
  grad.addColorStop(1, '#ff3300');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    const r = 1.2 + Math.random() * 3.8;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255, 245, 200, 0.4)' : 'rgba(180, 40, 0, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const sunspots = [
    { x: 320, y: 220, r: 18 },
    { x: 350, y: 235, r: 12 },
    { x: 680, y: 280, r: 22 },
    { x: 710, y: 265, r: 14 },
    { x: 490, y: 190, r: 10 },
  ];

  sunspots.forEach((spot) => {
    const facGrad = ctx.createRadialGradient(spot.x, spot.y, spot.r * 0.4, spot.x, spot.y, spot.r * 2.8);
    facGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    facGrad.addColorStop(0.4, 'rgba(255, 200, 80, 0.55)');
    facGrad.addColorStop(1, 'rgba(255, 100, 0, 0)');
    ctx.fillStyle = facGrad;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.r * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#883300';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.r * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#110200';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1c4f86';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#2f7a45';
  const continents = [
    [96, 92, 60, 32],
    [200, 116, 44, 28],
    [300, 84, 36, 24],
    [376, 140, 52, 24],
    [140, 180, 32, 16],
  ];
  for (const [x, y, rx, ry] of continents) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#e7eef6';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 240, 512, 16);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createBandedTexture(colors: string[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bandH = 256 / colors.length;
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * bandH, 512, bandH + 1);
  });

  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 12 + Math.random() * 24, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(7, 9, 14, 0.85)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 48, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.8, 0.95, 1);
  return sprite;
}

function createStarSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(235, 245, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(180, 215, 255, 0.4)');
  grad.addColorStop(0.8, 'rgba(120, 160, 255, 0.1)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMultiLayeredStarfield(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'multi_layered_starfield';

  const starTexture = createStarSpriteTexture();

  const spectralColors = [
    new THREE.Color('#60a5fa'),
    new THREE.Color('#93c5fd'),
    new THREE.Color('#f8fafc'),
    new THREE.Color('#fef08a'),
    new THREE.Color('#f97316'),
    new THREE.Color('#ef4444'),
  ];

  // 1. LAYER 1: Near Solar Neighborhood Stars
  const layer1Count = 5000;
  const pos1 = new Float32Array(layer1Count * 3);
  const col1 = new Float32Array(layer1Count * 3);

  for (let i = 0; i < layer1Count; i++) {
    const r = 15 + Math.pow(Math.random(), 1.2) * 480;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos((Math.random() * 2) - 1);

    pos1[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos1[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos1[i * 3 + 2] = r * Math.cos(phi);

    const c = spectralColors[Math.floor(Math.random() * spectralColors.length)];
    col1[i * 3] = c.r;
    col1[i * 3 + 1] = c.g;
    col1[i * 3 + 2] = c.b;
  }

  const geo1 = new THREE.BufferGeometry();
  geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
  geo1.setAttribute('color', new THREE.BufferAttribute(col1, 3));

  const mat1 = new THREE.PointsMaterial({
    map: starTexture,
    size: 2.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(geo1, mat1));

  // 2. LAYER 2: Milky Way Galactic Disk Stars
  const layer2Count = 18000;
  const pos2 = new Float32Array(layer2Count * 3);
  const col2 = new Float32Array(layer2Count * 3);

  for (let i = 0; i < layer2Count; i++) {
    const r = 500 + Math.pow(Math.random(), 0.8) * 1400;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.PI / 2) + (Math.random() - 0.5) * (i % 3 === 0 ? 1.4 : 0.45);

    pos2[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos2[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos2[i * 3 + 2] = r * Math.cos(phi);

    const c = spectralColors[Math.floor(Math.random() * spectralColors.length)];
    col2[i * 3] = c.r * 0.9;
    col2[i * 3 + 1] = c.g * 0.9;
    col2[i * 3 + 2] = c.b * 0.9;
  }

  const geo2 = new THREE.BufferGeometry();
  geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
  geo2.setAttribute('color', new THREE.BufferAttribute(col2, 3));

  const mat2 = new THREE.PointsMaterial({
    map: starTexture,
    size: 1.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(geo2, mat2));

  // 3. LAYER 3: Deep Intergalactic Cosmic Shell
  const layer3Count = 24000;
  const pos3 = new Float32Array(layer3Count * 3);
  const col3 = new Float32Array(layer3Count * 3);

  for (let i = 0; i < layer3Count; i++) {
    const r = 2500 + Math.random() * 5500;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos((Math.random() * 2) - 1);

    pos3[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos3[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos3[i * 3 + 2] = r * Math.cos(phi);

    const c = spectralColors[Math.floor(Math.random() * spectralColors.length)];
    col3[i * 3] = c.r * 0.75;
    col3[i * 3 + 1] = c.g * 0.75;
    col3[i * 3 + 2] = c.b * 0.75;
  }

  const geo3 = new THREE.BufferGeometry();
  geo3.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
  geo3.setAttribute('color', new THREE.BufferAttribute(col3, 3));

  const mat3 = new THREE.PointsMaterial({
    map: starTexture,
    size: 1.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(geo3, mat3));

  return group;
}

/**
 * Creates the authentic 3D Barred Spiral Milky Way Galaxy model
 */
function create3DMilkyWayGalaxy(): { group: THREE.Group; haloMaterial: THREE.ShaderMaterial } {
  const dmHaloMat = createDarkMatterHaloMaterial();
  const group = createMilkyWayBarredSpiral(dmHaloMat, initialGalactic.diskPosition);
  return { group, haloMaterial: dmHaloMat };
}

function create3DGalaxyModel(id: string, colorHex: string, size: number, phase: number): { group: THREE.Group; haloMaterial: THREE.ShaderMaterial } {
  const group = new THREE.Group();
  group.rotation.set(0.8 + phase * 0.2, phase * 1.5, 0.3);

  // Volumetric Dark Matter Halo Sphere Mesh around Galaxy
  const dmHaloGeo = new THREE.SphereGeometry(size * 4.2, 28, 28);
  const dmHaloMat = createDarkMatterHaloMaterial();
  const dmHaloMesh = new THREE.Mesh(dmHaloGeo, dmHaloMat);
  group.add(dmHaloMesh);

  if (id === 'm87') {
    const bhGeo = new THREE.SphereGeometry(size * 0.6, 24, 24);
    const bhMat = new THREE.MeshBasicMaterial({ color: '#030508' });
    group.add(new THREE.Mesh(bhGeo, bhMat));

    const ringGeo = new THREE.RingGeometry(size * 0.8, size * 2.8, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.2;
    group.add(ringMesh);

    const jetGeo = new THREE.ConeGeometry(size * 1.2, size * 8, 16);
    const jetMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
    });
    const jetMesh = new THREE.Mesh(jetGeo, jetMat);
    jetMesh.position.set(0, size * 4, 0);
    group.add(jetMesh);
    return { group, haloMaterial: dmHaloMat };
  }

  if (id === 'ton618') {
    const bhGeo = new THREE.SphereGeometry(size * 0.8, 28, 28);
    const bhMat = new THREE.MeshBasicMaterial({ color: '#000000' });
    group.add(new THREE.Mesh(bhGeo, bhMat));

    const ringGeo = new THREE.RingGeometry(size * 1.1, size * 4.5, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.1;
    group.add(ringMesh);

    const jet1Geo = new THREE.ConeGeometry(size * 1.8, size * 12, 16);
    const jet1Mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    const jet1 = new THREE.Mesh(jet1Geo, jet1Mat);
    jet1.position.set(0, size * 6, 0);
    group.add(jet1);

    const jet2 = jet1.clone();
    jet2.rotation.x = Math.PI;
    jet2.position.set(0, -size * 6, 0);
    group.add(jet2);

    return { group, haloMaterial: dmHaloMat };
  }

  const particleCount = id === 'andromeda' ? 2400 : 1200;
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    const arm = i % 2;
    const rNorm = 0.08 + 0.92 * Math.sqrt(Math.random());
    const angle = (rNorm * 8.5) + arm * Math.PI + (Math.random() - 0.5) * 0.35;
    const dist = rNorm * size * 2.8;

    positions[i * 3] = Math.cos(angle) * dist;
    positions[i * 3 + 1] = (Math.random() - 0.5) * (size * 0.3);
    positions[i * 3 + 2] = Math.sin(angle) * dist;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.6,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(geo, mat));

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#fff8e7',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(size * 0.5, 16, 16), coreMat));

  return { group, haloMaterial: dmHaloMat };
}

function createBlackHoleModel(size: number, isSupermassive: boolean): THREE.Group {
  const group = new THREE.Group();
  const bhGeo = new THREE.SphereGeometry(size * (isSupermassive ? 0.45 : 0.35), 24, 24);
  const bhMat = new THREE.MeshBasicMaterial({ color: '#030508' });
  group.add(new THREE.Mesh(bhGeo, bhMat));

  const ringGeo = new THREE.RingGeometry(size * 0.65, size * (isSupermassive ? 2.2 : 1.55), 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: isSupermassive ? '#e3a23b' : '#9aa4b5',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2.3;
  group.add(ringMesh);
  return group;
}

export const CosmicCanvas: React.FC<CosmicCanvasProps> = ({
  currentTimeMs,
  showOrbits,
  activeCategories,
  selectedId,
  followingId,
  onPickObject,
  onSampleFrameMs,
  targetFlyId,
  targetFlyNonce,
  hudVisible = true,
  showConstellationOverlays = true,
  onToggleConstellationOverlays,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const cameraRigRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const xrSessionRef = useRef<XRSession | null>(null);

  const [xrSupported, setXrSupported] = useState<boolean>(false);
  const [inXR, setInXR] = useState<boolean>(false);
  const [xrNotice, setXrNotice] = useState<string | null>(null);

  const [currentZoomDist, setCurrentZoomDist] = useState<number>(150);
  const currentZoomDistRef = useRef<number>(150);

  useEffect(() => {
    let mounted = true;
    if (typeof navigator !== 'undefined' && navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          if (mounted) setXrSupported(supported);
        })
        .catch(() => {
          if (mounted) setXrSupported(false);
        });
    }
    return () => {
      mounted = false;
    };
  }, []);

  const bodyGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const bodyMeshesRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const cometHandlesRef = useRef<Map<string, CometModelHandle>>(new Map());
  const orbitLinesRef = useRef<Map<string, THREE.Line>>(new Map());
  const labelSpritesRef = useRef<Map<string, THREE.Sprite>>(new Map());
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2());

  // Dynamic Real-Time Solar Galactic Kinematics
  const sunLightRef = useRef<THREE.PointLight | null>(null);
  const heliosphereRef = useRef<THREE.Mesh | null>(null);
  const debrisBeltsRef = useRef<THREE.Group | null>(null);
  const probeTrailsRef = useRef<THREE.LineSegments | null>(null);
  const voyagerTrailsRef = useRef<THREE.LineSegments | null>(null);
  const solarApexArrowRef = useRef<THREE.ArrowHelper | null>(null);
  const spurBeaconRef = useRef<THREE.Object3D | null>(null);
  const constellationLinesRef = useRef<THREE.LineSegments | null>(null);
  const constellationOverlaysRef = useRef<ConstellationOverlaysHandle | null>(null);
  const constellationOverlayFactorRef = useRef<number>(showConstellationOverlays ? 1 : 0);
  const showConstellationOverlaysRef = useRef<boolean>(showConstellationOverlays);
  showConstellationOverlaysRef.current = showConstellationOverlays;
  const activeCategoriesRef = useRef<Record<CelestialCategory, boolean>>(activeCategories);
  activeCategoriesRef.current = activeCategories;
  const solarGalacticPosRef = useRef<THREE.Vector3>(new THREE.Vector3(SOLAR_GALACTIC_OFFSET.x, SOLAR_GALACTIC_OFFSET.y, SOLAR_GALACTIC_OFFSET.z));

  const galacticState = computeSolarGalacticState(currentTimeMs);
  const [showGalacticTelemetry, setShowGalacticTelemetry] = useState<boolean>(false);
  const [galacticHudMinimized, setGalacticHudMinimized] = useState<boolean>(false);
  const [scaleBarMinimized, setScaleBarMinimized] = useState<boolean>(false);

  // Dark Matter Halos & WebGL Filament Materials references
  const darkMatterMaterialsRef = useRef<THREE.ShaderMaterial[]>([]);
  const darkMatterIntensityRef = useRef<number>(0);

  const isTransitioningRef = useRef<boolean>(false);
  const targetCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const targetLookAtRef = useRef<THREE.Vector3>(new THREE.Vector3());

  const followingIdRef = useRef<string | null>(followingId);
  const prevFollowedPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const hasFollowedPosRef = useRef<boolean>(false);

  useEffect(() => {
    followingIdRef.current = followingId;
    hasFollowedPosRef.current = false;
  }, [followingId]);

  const texturesRef = useRef<{
    sun?: THREE.CanvasTexture;
    earth?: THREE.CanvasTexture;
    jupiter?: THREE.CanvasTexture;
    saturn?: THREE.CanvasTexture;
    neptune?: THREE.CanvasTexture;
    mars?: THREE.CanvasTexture;
    pluto?: THREE.CanvasTexture;
  }>({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#05070c');
    sceneRef.current = scene;

    const currentSolar = solarGalacticPosRef.current;

    const cameraRig = new THREE.Group();
    cameraRig.name = 'webxr_camera_rig';
    scene.add(cameraRig);
    cameraRigRef.current = cameraRig;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.05, 18000);
    camera.position.set(currentSolar.x + 22, currentSolar.y + 70, currentSolar.z + 150);
    cameraRig.add(camera);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.1;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.minDistance = 0.5;
    controls.maxDistance = 4500;
    controls.target.copy(currentSolar);
    controlsRef.current = controls;

    // WebXR Controllers (Laser Pointer Picking inside VR)
    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -45),
    ]);
    const rayMat = new THREE.LineBasicMaterial({
      color: '#2fdbc4',
      transparent: true,
      opacity: 0.75,
    });

    const controllerTempMatrix = new THREE.Matrix4();
    const handleVRSelectStart = (event: { target: THREE.XRTargetRaySpace }) => {
      const controller = event.target;
      controllerTempMatrix.identity().extractRotation(controller.matrixWorld);
      raycasterRef.current.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      raycasterRef.current.ray.direction.set(0, 0, -1).applyMatrix4(controllerTempMatrix);

      const interactiveMeshes: THREE.Object3D[] = [];
      bodyGroupsRef.current.forEach((group) => {
        if (group.visible) {
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh || (child as THREE.Sprite).isSprite) {
              interactiveMeshes.push(child);
            }
          });
        }
      });

      const intersects = raycasterRef.current.intersectObjects(interactiveMeshes, false);
      if (intersects.length > 0) {
        let hitObject: THREE.Object3D | null = intersects[0].object;
        while (hitObject && hitObject !== scene) {
          if (hitObject.name && bodyGroupsRef.current.has(hitObject.name)) {
            haptics.selectTarget();
            onPickObject(hitObject.name);
            return;
          }
          hitObject = hitObject.parent;
        }
      }
    };

    const controller0 = renderer.xr.getController(0);
    const controller1 = renderer.xr.getController(1);
    const rayLine0 = new THREE.Line(rayGeo, rayMat);
    const rayLine1 = new THREE.Line(rayGeo, rayMat);
    rayLine0.visible = false;
    rayLine1.visible = false;
    controller0.add(rayLine0);
    controller1.add(rayLine1);
    controller0.addEventListener('selectstart', handleVRSelectStart as any);
    controller1.addEventListener('selectstart', handleVRSelectStart as any);
    cameraRig.add(controller0);
    cameraRig.add(controller1);

    const savedDesktopCamPos = new THREE.Vector3();
    const handleXRSessionStart = () => {
      savedDesktopCamPos.copy(camera.position);
      controls.enabled = false;
      isTransitioningRef.current = false;
      const focusAnchor = controls.target.clone();
      cameraRig.position.set(focusAnchor.x, focusAnchor.y + 4, focusAnchor.z + 24);
      camera.position.set(0, 0, 0);
      rayLine0.visible = true;
      rayLine1.visible = true;
      setInXR(true);
      haptics.xrTransition();
    };

    const handleXRSessionEnd = () => {
      rayLine0.visible = false;
      rayLine1.visible = false;
      cameraRig.position.set(0, 0, 0);
      if (savedDesktopCamPos.lengthSq() > 0) {
        camera.position.copy(savedDesktopCamPos);
      } else {
        camera.position.copy(controls.target).add(new THREE.Vector3(22, 60, 140));
      }
      controls.enabled = true;
      controls.update();
      xrSessionRef.current = null;
      setInXR(false);
      haptics.xrTransition();
    };

    renderer.xr.addEventListener('sessionstart', handleXRSessionStart);
    renderer.xr.addEventListener('sessionend', handleXRSessionEnd);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.42);
    scene.add(ambientLight);

    const sunLight = new THREE.PointLight(0xfff6e4, 110, 320, 1.8);
    sunLight.position.copy(currentSolar);
    scene.add(sunLight);
    sunLightRef.current = sunLight;

    // Heliosphere Boundary Mesh (~120 AU Heliopause calibrated to compressed distance: 12 * 120^0.55 ≈ 167)
    const helioGeo = new THREE.SphereGeometry(167, 32, 24);
    const helioMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    });
    const helioMesh = new THREE.Mesh(helioGeo, helioMat);
    helioMesh.name = 'heliosphere_boundary';
    helioMesh.position.copy(currentSolar);
    scene.add(helioMesh);
    heliosphereRef.current = helioMesh;

    // Instanced Main Asteroid Belt + Kuiper Belt
    const beltsGroup = createSolarDebrisBelts();
    beltsGroup.position.copy(currentSolar);
    scene.add(beltsGroup);
    debrisBeltsRef.current = beltsGroup;

    // Solar Apex Velocity Vector Arrow (heading toward Hercules / Vega)
    const apexArrow = new THREE.ArrowHelper(
      new THREE.Vector3(galacticState.velocityDirection.x, galacticState.velocityDirection.y, galacticState.velocityDirection.z),
      currentSolar,
      34,
      0xf59e0b,
      6,
      3.2
    );
    apexArrow.name = 'solar_apex_arrow';
    scene.add(apexArrow);
    solarApexArrowRef.current = apexArrow;

    // Multi-Layered Starfield
    const multiLayerStarfield = createMultiLayeredStarfield();
    scene.add(multiLayerStarfield);

    // 3D Milky Way Structure with Dark Matter Halo
    const { group: milkyWay3D, haloMaterial: mwHaloMat } = create3DMilkyWayGalaxy();
    milkyWay3D.position.set(0, 0, 0);
    scene.add(milkyWay3D);
    darkMatterMaterialsRef.current.push(mwHaloMat);

    const spurBeacon = milkyWay3D.getObjectByName('orion_spur_beacon_group');
    if (spurBeacon) {
      spurBeaconRef.current = spurBeacon;
    }

    // Build Intergalactic Cosmic Web Filaments (Gravitational Scaffolding Tubes)
    const filamentConnections: [string, string][] = [
      ['milkyway', 'andromeda'],
      ['milkyway', 'triangulum'],
      ['milkyway', 'lmc'],
      ['andromeda', 'triangulum'],
      ['andromeda', 'whirlpool'],
      ['whirlpool', 'm87'],
      ['m87', 'sombrero'],
      ['sombrero', 'ton618'],
    ];

    filamentConnections.forEach(([id1, id2]) => {
      const spec1 = CELESTIAL_MAP.get(id1);
      const spec2 = CELESTIAL_MAP.get(id2);
      if (!spec1 || !spec2) return;

      const p1 = new THREE.Vector3();
      const p2 = new THREE.Vector3();
      const temp1 = { x: 0, y: 0, z: 0 };
      const temp2 = { x: 0, y: 0, z: 0 };

      if (computeCelestialPosition(id1, Date.now(), temp1) && computeCelestialPosition(id2, Date.now(), temp2)) {
        p1.set(temp1.x, temp1.y, temp1.z);
        p2.set(temp2.x, temp2.y, temp2.z);

        // Gravitational curve deflection mid-point
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        mid.y += (Math.random() - 0.5) * 80;
        mid.x += (Math.random() - 0.5) * 60;

        const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
        const tubeGeo = new THREE.TubeGeometry(curve, 36, 2.2, 8, false);
        const tubeMat = createCosmicFilamentMaterial();
        const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        scene.add(tubeMesh);

        darkMatterMaterialsRef.current.push(tubeMat);
      }
    });

    // Build Constellation Asterism Stick-Figure Lines (Orion & Orion's Belt, Big Dipper, Cassiopeia, etc.)
    const constelLinePositions: number[] = [];
    CONSTELLATION_LINES.forEach(([id1, id2]) => {
      const temp1 = { x: 0, y: 0, z: 0 };
      const temp2 = { x: 0, y: 0, z: 0 };
      if (computeCelestialPosition(id1, 0, temp1) && computeCelestialPosition(id2, 0, temp2)) {
        constelLinePositions.push(temp1.x, temp1.y, temp1.z);
        constelLinePositions.push(temp2.x, temp2.y, temp2.z);
      }
    });

    if (constelLinePositions.length > 0) {
      const constelGeo = new THREE.BufferGeometry();
      constelGeo.setAttribute('position', new THREE.Float32BufferAttribute(constelLinePositions, 3));
      const constelMat = new THREE.LineBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
      });
      const constelLines = new THREE.LineSegments(constelGeo, constelMat);
      constelLines.name = 'constellation_lines';
      constelLines.position.copy(currentSolar);
      constelLines.visible = activeCategories.constellation ?? true;
      scene.add(constelLines);
      constellationLinesRef.current = constelLines;
    }

    // Build Toggleable 4D Sky Sphere Constellation Overlays (Historical Graticule, Chart Lines & Mythological Art)
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const overlaysHandle = createConstellationSkyOverlays(175.4, maxAniso);
    overlaysHandle.group.position.copy(currentSolar);
    overlaysHandle.setVisibilityFactor(showConstellationOverlaysRef.current ? 1 : 0);
    scene.add(overlaysHandle.group);
    constellationOverlaysRef.current = overlaysHandle;

    texturesRef.current.sun = createSunTexture();
    texturesRef.current.earth = createEarthTexture();
    texturesRef.current.jupiter = createBandedTexture([
      '#f0e2c0',
      '#c47a3a',
      '#f6edd8',
      '#a35a28',
      '#e7d3a8',
      '#8a4e24',
    ]);
    texturesRef.current.saturn = createBandedTexture([
      '#d9c698',
      '#e9d9b2',
      '#cbb37d',
      '#f3e5c3',
      '#c5ac78',
    ]);
    texturesRef.current.neptune = createBandedTexture([
      '#3152a8',
      '#4e75d0',
      '#284491',
      '#648de6',
      '#3556b0',
    ]);
    texturesRef.current.mars = createBandedTexture([
      '#c4623e',
      '#e08a62',
      '#9a4630',
      '#d4724b',
    ]);
    texturesRef.current.pluto = createBandedTexture([
      '#cdb9a5',
      '#f2e8dc',
      '#7a5c4b',
      '#dfd1c1',
    ]);

    // Build Mesh representations
    CELESTIAL_OBJECTS.forEach((spec) => {
      const group = new THREE.Group();
      group.name = spec.id;

      let primaryMesh: THREE.Object3D | null = null;

      if (spec.id === 'sun') {
        const sunGeo = new THREE.SphereGeometry(spec.size, 36, 36);
        const sunMat = new THREE.MeshBasicMaterial({
          map: texturesRef.current.sun,
        });
        primaryMesh = new THREE.Mesh(sunGeo, sunMat);
        group.add(primaryMesh);

        const chromoGeo = new THREE.SphereGeometry(spec.size * 1.08, 24, 24);
        const chromoMat = new THREE.MeshBasicMaterial({
          color: '#ff8c00',
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(chromoGeo, chromoMat));

        const coronaGeo = new THREE.SphereGeometry(spec.size * 1.85, 32, 32);
        const coronaMat = new THREE.MeshBasicMaterial({
          color: '#e3a23b',
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(coronaGeo, coronaMat));

        const flareBeamGeo = new THREE.ConeGeometry(spec.size * 0.45, spec.size * 2.8, 16);
        const flareBeamMat = new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
        });
        const flareBeam = new THREE.Mesh(flareBeamGeo, flareBeamMat);
        flareBeam.name = 'sun_flare_beam';
        flareBeam.position.set(spec.size * 0.7, spec.size * 0.5, spec.size * 0.8);
        flareBeam.rotation.set(0.6, 0.8, -0.4);
        group.add(flareBeam);
      } else if (spec.id === 'sgr') {
        primaryMesh = createBlackHoleModel(spec.size * 1.8, true);
        group.add(primaryMesh);
      } else if (spec.id === 'earth') {
        const earthGeo = new THREE.SphereGeometry(spec.size, 32, 32);
        const earthMat = new THREE.MeshStandardMaterial({
          map: texturesRef.current.earth,
          roughness: 0.7,
        });
        primaryMesh = new THREE.Mesh(earthGeo, earthMat);
        group.add(primaryMesh);
      } else if (spec.id === 'jupiter') {
        const jupGeo = new THREE.SphereGeometry(spec.size, 32, 32);
        const jupMat = new THREE.MeshStandardMaterial({
          map: texturesRef.current.jupiter,
          roughness: 0.55,
        });
        primaryMesh = new THREE.Mesh(jupGeo, jupMat);
        group.add(primaryMesh);
      } else if (spec.id === 'saturn') {
        primaryMesh = createSaturnModel(spec.size, texturesRef.current.saturn!);
        group.add(primaryMesh);
      } else if (spec.id === 'uranus') {
        primaryMesh = createUranusModel(spec.size);
        group.add(primaryMesh);
      } else if (spec.id === 'neptune') {
        const nepGeo = new THREE.SphereGeometry(spec.size, 28, 24);
        const nepMat = new THREE.MeshStandardMaterial({
          map: texturesRef.current.neptune,
          roughness: 0.48,
        });
        primaryMesh = new THREE.Mesh(nepGeo, nepMat);
        group.add(primaryMesh);
        const nepRing = new THREE.Mesh(
          new THREE.RingGeometry(spec.size * 1.45, spec.size * 1.56, 40),
          new THREE.MeshBasicMaterial({ color: '#60a5fa', side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false })
        );
        nepRing.rotation.x = Math.PI / 2;
        group.add(nepRing);
      } else if (spec.id === 'pluto') {
        const plGeo = new THREE.SphereGeometry(spec.size, 24, 20);
        const plMat = new THREE.MeshStandardMaterial({
          map: texturesRef.current.pluto,
          roughness: 0.85,
        });
        primaryMesh = new THREE.Mesh(plGeo, plMat);
        group.add(primaryMesh);
      } else if (spec.id === 'mars') {
        const marsGeo = new THREE.SphereGeometry(spec.size, 28, 28);
        const marsMat = new THREE.MeshStandardMaterial({
          map: texturesRef.current.mars,
          roughness: 0.8,
        });
        primaryMesh = new THREE.Mesh(marsGeo, marsMat);
        group.add(primaryMesh);
      } else if (spec.id === 'jwst') {
        const { group: jwstModel } = createJWST3DModel();
        primaryMesh = jwstModel;
        group.add(primaryMesh);
      } else if (spec.id === 'voyager1' || spec.id === 'voyager2') {
        primaryMesh = createVoyager3DModel(spec.id === 'voyager1' ? 0.34 : 0.29, spec.id === 'voyager2');
        group.add(primaryMesh);
      } else if (
        spec.id === 'hubble' ||
        spec.id === 'iss' ||
        spec.id === 'parker' ||
        spec.id === 'newhorizons' ||
        spec.id === 'juno' ||
        spec.id === 'pioneer10' ||
        spec.id === 'artemis2' ||
        spec.id === 'starship_hls' ||
        spec.id === 'capstone' ||
        spec.id === 'escapade' ||
        spec.id === 'starship_mars' ||
        spec.id === 'methane_sat' ||
        spec.id === 'rocketlab_electron' ||
        spec.id === 'spacex_starlink'
      ) {
        primaryMesh = createSimpleSpacecraftModel(spec.id, 0.28);
        group.add(primaryMesh);
      } else if (spec.category === 'comet') {
        const cometHandle = createComet3DModel(spec.id, spec.color, spec.size);
        primaryMesh = cometHandle.group;
        group.add(primaryMesh);
        cometHandlesRef.current.set(spec.id, cometHandle);
      } else if (spec.category === 'nearmiss') {
        primaryMesh = createNearMissMarkerModel(spec.id, spec.color, spec.size);
        group.add(primaryMesh);
      } else if (spec.category === 'galaxy') {
        const { group: galGroup, haloMaterial: galHaloMat } = create3DGalaxyModel(spec.id, spec.color, spec.size, spec.phase);
        primaryMesh = galGroup;
        group.add(primaryMesh);
        darkMatterMaterialsRef.current.push(galHaloMat);
      } else if (spec.category === 'sn') {
        const remGeo = new THREE.SphereGeometry(spec.size * 0.22, 16, 16);
        const remMat = new THREE.MeshBasicMaterial({ color: '#fff6e4' });
        primaryMesh = new THREE.Mesh(remGeo, remMat);
        group.add(primaryMesh);

        const blastGeo = new THREE.SphereGeometry(spec.size * 0.72, 18, 18);
        const blastMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          wireframe: true,
          transparent: true,
          opacity: 0.28,
        });
        group.add(new THREE.Mesh(blastGeo, blastMat));
      } else if (spec.category === 'bh' || spec.category === 'smbh') {
        primaryMesh = createBlackHoleModel(spec.size, spec.category === 'smbh');
        group.add(primaryMesh);
      } else if (spec.category === 'exoplanet') {
        const exoGeo = new THREE.SphereGeometry(spec.size, 28, 28);
        const exoMat = new THREE.MeshStandardMaterial({
          color: spec.color,
          roughness: 0.5,
          metalness: 0.1,
        });
        primaryMesh = new THREE.Mesh(exoGeo, exoMat);
        group.add(primaryMesh);

        const atmosGeo = new THREE.SphereGeometry(spec.size * 1.2, 24, 24);
        const atmosMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(atmosGeo, atmosMat));

        const ringGeo = new THREE.RingGeometry(spec.size * 1.4, spec.size * 1.55, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.25,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        group.add(ringMesh);
      } else if (spec.category === 'constellation') {
        const starGeo = new THREE.SphereGeometry(spec.size * 0.85, 20, 20);
        const starMat = new THREE.MeshBasicMaterial({ color: spec.color });
        primaryMesh = new THREE.Mesh(starGeo, starMat);
        group.add(primaryMesh);

        // Luminous stellar corona
        const coronaGeo = new THREE.SphereGeometry(spec.size * 1.9, 16, 16);
        const coronaMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(coronaGeo, coronaMat));

        // Outer diffraction halo
        const haloGeo = new THREE.SphereGeometry(spec.size * 3.4, 16, 16);
        const haloMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(haloGeo, haloMat));
      } else {
        const sphGeo = new THREE.SphereGeometry(spec.size, 24, 24);
        const sphMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.62, metalness: 0.05 });
        primaryMesh = new THREE.Mesh(sphGeo, sphMat);
        group.add(primaryMesh);
      }

      if (primaryMesh) {
        bodyMeshesRef.current.set(spec.id, primaryMesh);
      }

      const sprite = createLabelSprite(spec.name);
      sprite.position.set(0, spec.size + 0.45, 0);
      group.add(sprite);
      labelSpritesRef.current.set(spec.id, sprite);

      scene.add(group);
      bodyGroupsRef.current.set(spec.id, group);

      if (spec.orbit) {
        const pathPoints = generateOrbitPath(spec.id, currentTimeMs);
        if (pathPoints) {
          const lineGeo = new THREE.BufferGeometry().setFromPoints(
            pathPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
          );
          const isHalley = spec.id === 'halley';
          const isNearMiss = spec.category === 'nearmiss';
          const lineMat = new THREE.LineBasicMaterial({
            color: isHalley
              ? '#38bdf8'
              : isNearMiss
              ? '#fbbf24'
              : spec.category === 'comet'
              ? '#5eead4'
              : '#2a3548',
            transparent: true,
            opacity: isHalley ? 0.68 : isNearMiss ? 0.62 : spec.category === 'comet' ? 0.48 : 0.45,
          });
          const line = new THREE.Line(lineGeo, lineMat);
          line.position.copy(currentSolar);
          scene.add(line);
          orbitLinesRef.current.set(spec.id, line);
        }
      }
    });

    // Interstellar Voyager Trajectory Rays from the Sun (Voyager 1 & Voyager 2)
    const voyagerRayIds = ['voyager1', 'voyager2'];
    const voyagerRayPts: number[] = [];
    const tmpProbePos: Vector3D = { x: 0, y: 0, z: 0 };
    voyagerRayIds.forEach((pid) => {
      if (computeCelestialPosition(pid, currentTimeMs, tmpProbePos)) {
        voyagerRayPts.push(0, 0, 0, tmpProbePos.x, tmpProbePos.y, tmpProbePos.z);
      }
    });
    if (voyagerRayPts.length > 0) {
      const vRayGeo = new THREE.BufferGeometry();
      vRayGeo.setAttribute('position', new THREE.Float32BufferAttribute(voyagerRayPts, 3));
      const vRayMat = new THREE.LineBasicMaterial({
        color: '#2fdbc4',
        transparent: true,
        opacity: 0.45,
      });
      const vRays = new THREE.LineSegments(vRayGeo, vRayMat);
      vRays.position.copy(currentSolar);
      scene.add(vRays);
      voyagerTrailsRef.current = vRays;
    }

    // Outer Probe Trajectory Rays from the Sun (New Horizons & Pioneer 10)
    const probeRayIds = ['newhorizons', 'pioneer10'];
    const probeRayPts: number[] = [];
    probeRayIds.forEach((pid) => {
      if (computeCelestialPosition(pid, currentTimeMs, tmpProbePos)) {
        probeRayPts.push(0, 0, 0, tmpProbePos.x, tmpProbePos.y, tmpProbePos.z);
      }
    });
    if (probeRayPts.length > 0) {
      const pRayGeo = new THREE.BufferGeometry();
      pRayGeo.setAttribute('position', new THREE.Float32BufferAttribute(probeRayPts, 3));
      const pRayMat = new THREE.LineBasicMaterial({
        color: '#94a3b8',
        transparent: true,
        opacity: 0.32,
      });
      const pRays = new THREE.LineSegments(pRayGeo, pRayMat);
      pRays.position.copy(currentSolar);
      scene.add(pRays);
      probeTrailsRef.current = pRays;
    }

    const handleCanvasClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const interactiveMeshes: THREE.Object3D[] = [];

      bodyGroupsRef.current.forEach((group) => {
        if (group.visible) {
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh || (child as THREE.Sprite).isSprite) {
              interactiveMeshes.push(child);
            }
          });
        }
      });

      const intersects = raycasterRef.current.intersectObjects(interactiveMeshes, false);
      if (intersects.length > 0) {
        let hitObject: THREE.Object3D | null = intersects[0].object;
        while (hitObject && hitObject !== scene) {
          if (hitObject.name && bodyGroupsRef.current.has(hitObject.name)) {
            haptics.selectTarget();
            onPickObject(hitObject.name);
            return;
          }
          hitObject = hitObject.parent;
        }
      }
    };

    renderer.domElement.addEventListener('click', handleCanvasClick);

    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      if (rendererRef.current.xr.isPresenting) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    let lastTime = performance.now();
    let frameCount = 0;
    let accumulatedMs = 0;

    const animate = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      const frameDeltaMs = time - lastTime;
      lastTime = time;

      frameCount++;
      accumulatedMs += frameDeltaMs;
      if (frameCount >= 30) {
        onSampleFrameMs(accumulatedMs / frameCount);
        frameCount = 0;
        accumulatedMs = 0;
      }

      bodyMeshesRef.current.forEach((mesh, id) => {
        if (id === 'jupiter' || id === 'saturn') mesh.rotation.y += delta * 0.8;
        else if (id === 'sun') mesh.rotation.y += delta * 0.15;
        else if (id === 'mars') mesh.rotation.y += delta * 0.38;
      });

      const mw = scene.getObjectByName('milkyway_3d_structure');
      if (mw) {
        mw.rotation.y += delta * 0.03;
      }

      // Smooth lerp transition for WebGL Dark Matter Halos & Filaments
      const targetIntensity = activeCategoriesRef.current.darkmatter ? 1.0 : 0.0;
      darkMatterIntensityRef.current += (targetIntensity - darkMatterIntensityRef.current) * 0.08;

      darkMatterMaterialsRef.current.forEach((mat) => {
        if (mat.uniforms.uTime) mat.uniforms.uTime.value = time * 0.001;
        if (mat.uniforms.uIntensity) mat.uniforms.uIntensity.value = darkMatterIntensityRef.current;
      });

      // Smooth fade for toggleable 4D Sky Sphere Constellation Overlays
      if (constellationOverlaysRef.current) {
        const distFade =
          currentZoomDistRef.current > 950
            ? Math.max(0.18, 1 - (currentZoomDistRef.current - 950) / 1400)
            : 1.0;
        const targetOverlayFactor = showConstellationOverlaysRef.current ? distFade : 0.0;
        constellationOverlayFactorRef.current +=
          (targetOverlayFactor - constellationOverlayFactorRef.current) * 0.12;
        constellationOverlaysRef.current.setVisibilityFactor(constellationOverlayFactorRef.current);
      }

      if (!renderer.xr.isPresenting) {
        controls.update();

        if (cameraRef.current && controlsRef.current) {
          const dist = cameraRef.current.position.distanceTo(controlsRef.current.target);
          if (Math.abs(dist - currentZoomDistRef.current) > 2.0) {
            currentZoomDistRef.current = dist;
            setCurrentZoomDist(dist);
          }
        }

        if (isTransitioningRef.current && cameraRef.current) {
          controls.target.lerp(targetLookAtRef.current, 0.08);
          cameraRef.current.position.lerp(targetCamPosRef.current, 0.06);

          if (
            cameraRef.current.position.distanceTo(targetCamPosRef.current) < 0.6 &&
            controls.target.distanceTo(targetLookAtRef.current) < 0.3
          ) {
            isTransitioningRef.current = false;
          }
        }
      }

      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(animate);

    return () => {
      renderer.setAnimationLoop(null);
      if (xrSessionRef.current) {
        xrSessionRef.current.end().catch(() => undefined);
      }
      renderer.xr.removeEventListener('sessionstart', handleXRSessionStart);
      renderer.xr.removeEventListener('sessionend', handleXRSessionEnd);
      controller0.removeEventListener('selectstart', handleVRSelectStart as any);
      controller1.removeEventListener('selectstart', handleVRSelectStart as any);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleCanvasClick);
      constellationOverlaysRef.current?.dispose();
      constellationOverlaysRef.current = null;
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
      (Object.values(texturesRef.current) as Array<THREE.CanvasTexture | undefined>).forEach((tex) => tex?.dispose());
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const tempPos: Vector3D = { x: 0, y: 0, z: 0 };
    const gState = computeSolarGalacticState(currentTimeMs);
    const solarWorld = gState.worldPosition;
    solarGalacticPosRef.current.set(solarWorld.x, solarWorld.y, solarWorld.z);

    if (sunLightRef.current) {
      sunLightRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
    }
    if (heliosphereRef.current) {
      heliosphereRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
    }
    if (debrisBeltsRef.current) {
      debrisBeltsRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
    }
    if (voyagerTrailsRef.current) {
      voyagerTrailsRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
      voyagerTrailsRef.current.visible = (activeCategories.voyager ?? true) && showOrbits;
    }
    if (probeTrailsRef.current) {
      probeTrailsRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
      probeTrailsRef.current.visible = (activeCategories.probe ?? true) && showOrbits;
    }
    if (solarApexArrowRef.current) {
      solarApexArrowRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
      solarApexArrowRef.current.setDirection(
        new THREE.Vector3(gState.velocityDirection.x, gState.velocityDirection.y, gState.velocityDirection.z)
      );
    }
    if (spurBeaconRef.current) {
      spurBeaconRef.current.position.set(gState.diskPosition.x, gState.diskPosition.y, gState.diskPosition.z);
    }
    if (constellationLinesRef.current) {
      constellationLinesRef.current.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
      constellationLinesRef.current.visible = activeCategories.constellation ?? true;
    }
    if (constellationOverlaysRef.current) {
      constellationOverlaysRef.current.group.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
    }

    const sunVecTmp = new THREE.Vector3(solarWorld.x, solarWorld.y, solarWorld.z);

    CELESTIAL_OBJECTS.forEach((spec) => {
      const group = bodyGroupsRef.current.get(spec.id);
      if (!group) return;

      const isCategoryActive = activeCategories[spec.category] ?? true;
      group.visible = isCategoryActive;

      const isDeepSkyOrGalaxy = spec.category === 'galaxy' || spec.category === 'bh' || spec.category === 'smbh' || spec.id === 'sgr' || spec.id === 'milkyway';

      if (computeCelestialPosition(spec.id, currentTimeMs, tempPos)) {
        if (isDeepSkyOrGalaxy) {
          if (spec.id === 'sgr' || spec.id === 'milkyway') {
            group.position.set(0, 0, 0);
          } else {
            group.position.set(tempPos.x, tempPos.y, tempPos.z);
          }
        } else {
          group.position.set(tempPos.x + solarWorld.x, tempPos.y + solarWorld.y, tempPos.z + solarWorld.z);
        }

        if (spec.id === 'earth') {
          const daySeconds = (currentTimeMs / 1000) % 86400;
          const earthRotationRad = (daySeconds / 86400) * (2 * Math.PI);
          const mesh = bodyMeshesRef.current.get('earth');
          if (mesh) {
            mesh.rotation.y = earthRotationRad;
          }
        }

        if (spec.id === 'jwst' || spec.id === 'voyager1' || spec.id === 'voyager2') {
          const mesh = bodyMeshesRef.current.get(spec.id);
          if (mesh) {
            mesh.lookAt(solarWorld.x, solarWorld.y, solarWorld.z);
          }
        }

        if (spec.category === 'comet') {
          const handle = cometHandlesRef.current.get(spec.id);
          if (handle) {
            const helioUnits = Math.hypot(tempPos.x, tempPos.y, tempPos.z);
            handle.updateAntiSolarTails(sunVecTmp, group.position, helioUnits);
          }
        }
      }

      if (spec.orbit) {
        const line = orbitLinesRef.current.get(spec.id);
        if (line) {
          line.position.set(solarWorld.x, solarWorld.y, solarWorld.z);
          line.visible = showOrbits && isCategoryActive;
        }
      }
    });

    const activeFollowId = followingIdRef.current;
    if (activeFollowId) {
      const followedGroup = bodyGroupsRef.current.get(activeFollowId);
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (followedGroup && camera && controls) {
        if (hasFollowedPosRef.current) {
          const dx = followedGroup.position.x - prevFollowedPosRef.current.x;
          const dy = followedGroup.position.y - prevFollowedPosRef.current.y;
          const dz = followedGroup.position.z - prevFollowedPosRef.current.z;
          if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-6) {
            if (rendererRef.current?.xr.isPresenting && cameraRigRef.current) {
              cameraRigRef.current.position.x += dx;
              cameraRigRef.current.position.y += dy;
              cameraRigRef.current.position.z += dz;
            } else if (isTransitioningRef.current) {
              targetLookAtRef.current.x += dx;
              targetLookAtRef.current.y += dy;
              targetLookAtRef.current.z += dz;
              targetCamPosRef.current.x += dx;
              targetCamPosRef.current.y += dy;
              targetCamPosRef.current.z += dz;
            } else {
              controls.target.x += dx;
              controls.target.y += dy;
              controls.target.z += dz;
              camera.position.x += dx;
              camera.position.y += dy;
              camera.position.z += dz;
            }
          }
        }
        prevFollowedPosRef.current.copy(followedGroup.position);
        hasFollowedPosRef.current = true;
      }
    }
  }, [currentTimeMs, activeCategories, showOrbits]);

  useEffect(() => {
    if (!targetFlyId) return;
    jumpPreset(targetFlyId);
  }, [targetFlyId, targetFlyNonce]);

  const toggleXRSession = async () => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    if (xrSessionRef.current) {
      haptics.xrTransition();
      await xrSessionRef.current.end();
      xrSessionRef.current = null;
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.xr) {
      haptics.tap();
      setXrNotice('WebXR is not available in this browser (requires HTTPS + WebXR headset or emulator).');
      setTimeout(() => setXrNotice(null), 4000);
      return;
    }

    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      if (!supported) {
        haptics.tap();
        setXrNotice('No VR headset detected. Connect a WebXR headset or enable Chrome WebXR Emulator.');
        setTimeout(() => setXrNotice(null), 4500);
        return;
      }
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      xrSessionRef.current = session;
      await renderer.xr.setSession(session);
    } catch (err) {
      haptics.tap();
      setXrNotice(err instanceof Error ? err.message : 'Unable to start WebXR immersive session.');
      setTimeout(() => setXrNotice(null), 4500);
    }
  };

  const jumpPreset = (targetId: string) => {
    const group = bodyGroupsRef.current.get(targetId);
    const camera = cameraRef.current;
    const controls = controlsRef.current;

    if (group && camera && controls) {
      haptics.selectTarget();
      const spec = CELESTIAL_MAP.get(targetId);
      const offsetDist = spec ? Math.max(8.0, spec.size * 5.5) : 35;

      if (rendererRef.current?.xr.isPresenting && cameraRigRef.current) {
        cameraRigRef.current.position.set(
          group.position.x + offsetDist * 0.9,
          group.position.y + offsetDist * 0.4,
          group.position.z + offsetDist * 1.1
        );
      } else {
        targetLookAtRef.current.copy(group.position);
        targetCamPosRef.current.set(
          group.position.x + offsetDist * 1.35,
          group.position.y + offsetDist * 0.85,
          group.position.z + offsetDist * 1.7
        );
        isTransitioningRef.current = true;
      }
      onPickObject(targetId);
    }
  };

  const jumpScale = (scale: 'system' | 'jwst' | 'youarehere' | 'orion' | 'milkyway' | 'localgroup' | 'deepspace') => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    haptics.selectTarget();
    const currentSolar = solarGalacticPosRef.current;

    if (scale === 'system') {
      targetLookAtRef.current.copy(currentSolar);
      targetCamPosRef.current.set(currentSolar.x + 22, currentSolar.y + 70, currentSolar.z + 150);
    } else if (scale === 'jwst') {
      const jwstGroup = bodyGroupsRef.current.get('jwst');
      if (jwstGroup) {
        targetLookAtRef.current.copy(jwstGroup.position);
        targetCamPosRef.current.set(
          jwstGroup.position.x + 2.8,
          jwstGroup.position.y + 1.4,
          jwstGroup.position.z + 3.8
        );
      }
      onPickObject('jwst');
    } else if (scale === 'youarehere') {
      targetLookAtRef.current.set(currentSolar.x * 0.7, currentSolar.y * 0.7, currentSolar.z * 0.7);
      targetCamPosRef.current.set(currentSolar.x + 130, currentSolar.y + 260, currentSolar.z + 320);
    } else if (scale === 'orion') {
      const alnilamGroup = bodyGroupsRef.current.get('alnilam');
      if (alnilamGroup) {
        targetLookAtRef.current.copy(alnilamGroup.position);
        targetCamPosRef.current.set(
          alnilamGroup.position.x - 24,
          alnilamGroup.position.y + 12,
          alnilamGroup.position.z + 85
        );
      } else {
        targetLookAtRef.current.set(currentSolar.x + 18, currentSolar.y - 4, currentSolar.z - 170);
        targetCamPosRef.current.set(currentSolar.x, currentSolar.y + 20, currentSolar.z - 60);
      }
      onPickObject('alnilam');
    } else if (scale === 'milkyway') {
      targetLookAtRef.current.set(0, 0, 0);
      targetCamPosRef.current.set(180, 520, 680);
    } else if (scale === 'localgroup') {
      targetLookAtRef.current.set(0, 0, 0);
      targetCamPosRef.current.set(550, 1100, 1550);
    } else if (scale === 'deepspace') {
      targetLookAtRef.current.set(0, 0, 0);
      targetCamPosRef.current.set(1100, 2200, 2900);
    }
    if (rendererRef.current?.xr.isPresenting && cameraRigRef.current) {
      cameraRigRef.current.position.copy(targetCamPosRef.current);
    } else {
      isTransitioningRef.current = true;
    }
  };

  const getScaleBadge = (dist: number) => {
    if (dist < 220) return { label: '☀️ ORION SPUR — SOLAR SYSTEM SCALE (~100 AU)', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10' };
    if (dist < 850) return { label: '🌌 SAGITTARIUS A* — MILKY WAY GALAXY SCALE (~100k ly)', color: 'text-flare border-flare/30 bg-flare/10' };
    if (dist < 2100) return { label: '🪐 LOCAL GROUP GALAXIES (~10M ly)', color: 'text-signal border-signal/30 bg-signal/10' };
    return { label: '💫 OBSERVABLE UNIVERSE & DEEP QUASARS', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10' };
  };

  const scaleBadge = getScaleBadge(currentZoomDist);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-auto">
      <div
        ref={containerRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* SCALE & PRESET CONTROL BAR (Minimizable, No backdrop-blur over WebGL) */}
      {hudVisible && (
        scaleBarMinimized ? (
          <div className="pointer-events-auto absolute top-16 left-3 sm:left-4 z-20 flex items-center gap-1.5 bg-surface/94 px-2.5 py-1 border border-line rounded-lg shadow-xl">
            <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border uppercase truncate max-w-[190px] ${scaleBadge.color}`}>
              {scaleBadge.label.split('—')[0]}
            </span>
            {onToggleConstellationOverlays && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onToggleConstellationOverlays();
                }}
                className={`min-h-9 sm:min-h-7 px-2 text-[10px] font-mono border rounded flex items-center gap-1 ${
                  showConstellationOverlays
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 font-bold'
                    : 'border-line bg-bg text-muted hover:text-fg'
                }`}
                title="Toggle 4D Constellation Overlays"
              >
                <Sparkles className="w-3 h-3" />
                <span>Constellations</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setScaleBarMinimized(false)}
              className="min-h-9 sm:min-h-7 px-2 text-[10px] font-mono border border-line bg-bg hover:bg-raised text-fg rounded flex items-center gap-1"
              title="Expand Scale & Preset Bar"
            >
              <Maximize2 className="w-3 h-3 text-signal" />
              <span>Presets</span>
            </button>
          </div>
        ) : (
        <div className="pointer-events-auto absolute top-16 left-3 sm:left-4 z-20 flex items-center gap-1.5 overflow-x-auto bg-surface/94 px-2.5 py-1.5 border border-line rounded-lg shadow-2xl max-w-[calc(100vw-24px)]">
          <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider whitespace-nowrap ${scaleBadge.color}`}>
            {scaleBadge.label}
          </span>

          {activeCategories.darkmatter && (
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 uppercase tracking-wider whitespace-nowrap">
              Dark Matter Web
            </span>
          )}

          <div className="flex items-center gap-1.5 pl-1.5 border-l border-line/60 shrink-0">
            <button
              type="button"
              onClick={() => jumpScale('system')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-fg rounded transition-colors whitespace-nowrap"
              title="Zoom to Sun & Solar System in Orion Spur"
            >
              Solar System
            </button>
            <button
              type="button"
              onClick={() => jumpScale('jwst')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-semibold rounded transition-colors whitespace-nowrap"
              title="Fly camera directly to JWST at Sun-Earth L2"
            >
              JWST @ L2
            </button>
            <button
              type="button"
              onClick={() => jumpPreset('voyager1')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-signal font-semibold rounded transition-colors whitespace-nowrap"
              title="Fly to Voyager 1 beyond the Heliopause (>166 AU)"
            >
              Voyager 1
            </button>
            <button
              type="button"
              onClick={() => jumpPreset('voyager2')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-teal-500/30 bg-teal-500/10 hover:bg-teal-500/20 text-cyan-300 font-semibold rounded transition-colors whitespace-nowrap"
              title="Fly to Voyager 2 beyond the Heliopause (>138 AU)"
            >
              Voyager 2
            </button>
            <button
              type="button"
              onClick={() => jumpPreset('halley')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-semibold rounded transition-colors whitespace-nowrap"
              title="Fly to 1P/Halley Comet & twin anti-solar tails"
            >
              1P/Halley
            </button>
            <button
              type="button"
              onClick={() => jumpPreset('apophis')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-semibold rounded transition-colors whitespace-nowrap"
              title="Inspect Earth Near-Miss Asteroid 99942 Apophis"
            >
              Near-Miss
            </button>
            <button
              type="button"
              onClick={() => jumpScale('orion')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-cyan-300 rounded transition-colors whitespace-nowrap"
              title="Fly camera to Orion Constellation and Orion's Belt"
            >
              Orion
            </button>
            {onToggleConstellationOverlays && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onToggleConstellationOverlays();
                }}
                className={`min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border rounded transition-colors whitespace-nowrap flex items-center gap-1 ${
                  showConstellationOverlays
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 font-bold'
                    : 'border-line/60 bg-bg text-muted hover:text-fg'
                }`}
                title="Project historical star chart lines & mythological artistic renditions onto the 4D sky sphere"
              >
                <Sparkles className="w-3 h-3" />
                <span>Constellation Art</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => jumpScale('milkyway')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-flare font-semibold rounded transition-colors whitespace-nowrap"
              title="Zoom out to view 3D Barred Spiral Milky Way Galaxy"
            >
              Milky Way
            </button>
            <button
              type="button"
              onClick={() => jumpScale('localgroup')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-signal rounded transition-colors whitespace-nowrap"
              title="Zoom out to Local Group (Andromeda, Triangulum, LMC)"
            >
              Local Group
            </button>
            <button
              type="button"
              onClick={() => jumpScale('deepspace')}
              className="min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-purple-300 rounded transition-colors whitespace-nowrap"
              title="Zoom out to Observable Universe & Quasars"
            >
              Deep Space
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowGalacticTelemetry(!showGalacticTelemetry);
                setGalacticHudMinimized(false);
              }}
              className={`min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border rounded transition-colors whitespace-nowrap ${
                showGalacticTelemetry
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-300 font-bold'
                  : 'border-line/60 bg-bg text-muted hover:text-fg'
              }`}
              title="Toggle Live Real-Time Galactic Orbit & Solar System Telemetry"
            >
              Galactic HUD
            </button>
            <button
              type="button"
              onClick={toggleXRSession}
              className={`min-h-9 sm:min-h-7 px-2.5 text-[11px] font-mono border rounded transition-colors whitespace-nowrap flex items-center gap-1 ${
                inXR
                  ? 'border-signal bg-signal text-signal-ink font-bold'
                  : xrSupported
                  ? 'border-purple-400/60 bg-purple-500/20 text-purple-200 hover:bg-purple-500/30 font-semibold'
                  : 'border-line/60 bg-bg text-muted hover:text-fg'
              }`}
              title={
                inXR
                  ? 'Exit immersive WebXR VR session'
                  : xrSupported
                  ? 'Enter immersive WebXR Virtual Reality'
                  : 'WebXR Immersive VR (connect VR headset or WebXR Emulator)'
              }
              aria-label={inXR ? 'Exit WebXR Virtual Reality' : 'Enter WebXR Virtual Reality'}
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{inXR ? 'Exit VR' : 'Enter VR'}</span>
            </button>
            <button
              type="button"
              onClick={() => setScaleBarMinimized(true)}
              className="min-h-9 sm:min-h-7 px-2 text-[11px] font-mono border border-line/60 bg-bg hover:bg-raised text-muted hover:text-fg rounded transition-colors flex items-center justify-center"
              title="Minimize Scale & Preset Bar"
              aria-label="Minimize Scale & Preset Bar"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        )
      )}

      {hudVisible && xrNotice && (
        <div className="pointer-events-auto absolute top-28 right-3 sm:right-4 z-30 max-w-xs rounded-lg border border-purple-400/50 bg-surface/96 px-3 py-2 font-mono text-[11px] text-purple-200 shadow-2xl">
          {xrNotice}
        </div>
      )}

      {/* REAL-TIME GALACTIC ORBIT KINEMATICS FLOATING HUD */}
      {hudVisible && showGalacticTelemetry && (
        galacticHudMinimized ? (
          <div className="pointer-events-auto absolute top-28 left-3 sm:left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface/95 border border-amber-500/40 shadow-2xl font-mono text-[11px] text-fg">
            <span className="font-bold text-amber-300 uppercase">Galactic HUD</span>
            <span className="text-signal">230 km/s</span>
            <button
              type="button"
              onClick={() => setGalacticHudMinimized(false)}
              className="p-1 rounded hover:bg-raised text-muted hover:text-fg"
              title="Expand Galactic HUD"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowGalacticTelemetry(false)}
              className="p-1 rounded hover:bg-raised text-muted hover:text-fg"
              title="Close Galactic HUD"
            >
              ✕
            </button>
          </div>
        ) : (
        <div className="pointer-events-auto absolute top-28 left-3 sm:left-4 z-20 w-80 max-w-[90vw] p-3 rounded-lg bg-surface/95 border border-line shadow-2xl font-mono text-xs text-fg space-y-2">
          <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
            <span className="font-bold text-amber-300 uppercase text-[11px]">
              Solar Galactic Orbit Kinematics
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setGalacticHudMinimized(true)}
                className="p-1 text-muted hover:text-fg rounded hover:bg-raised"
                title="Minimize Galactic Telemetry HUD"
                aria-label="Minimize Galactic Telemetry HUD"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowGalacticTelemetry(false)}
                className="p-1 text-muted hover:text-fg text-sm leading-none rounded hover:bg-raised"
                title="Close Galactic Telemetry HUD"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-muted">Galactic Center:</span>
              <span className="font-bold text-fg">Sagittarius A* (26,670 ly)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Galactic Velocity:</span>
              <span className="font-bold text-signal">230 km/s (828,000 km/h)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Cosmic Year Period:</span>
              <span className="font-bold text-flare">~230 Million Years</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Galactic Orbit Progress:</span>
              <span className="font-bold text-amber-300">
                {(galacticState.galacticYearProgress * 100).toFixed(4)}% (Rev #{galacticState.galacticRevolutionsTotal.toFixed(2)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Current Spiral Arm:</span>
              <span className="font-bold text-cyan-300">{galacticState.spiralArm}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Disk Midplane Offset:</span>
              <span className="font-bold text-fg">+{galacticState.verticalHeightLy.toFixed(0)} ly (northward)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Solar Apex Heading:</span>
              <span className="font-bold text-amber-400 truncate max-w-[150px] text-right" title={galacticState.solarApexConstellation}>
                {galacticState.solarApexConstellation}
              </span>
            </div>
          </div>

          <div className="pt-1.5 border-t border-line/40 flex items-center justify-between text-[10px] text-muted">
            <span>Heliopause: ~120 AU</span>
            <button
              type="button"
              onClick={() => jumpScale('youarehere')}
              className="text-cyan-400 hover:underline font-bold"
            >
              Fly to Orion Spur ↗
            </button>
          </div>
        </div>
        )
      )}
    </div>
  );
};
