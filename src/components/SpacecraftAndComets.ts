import * as THREE from 'three';

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createSoftGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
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

/**
 * Authentic 3D Milky Way Barred Spiral Galaxy (SBbc Hubble Type)
 * Includes:
 * - Sgr A* central supermassive black hole & relativistic accretion ring
 * - ~27° tilted central stellar bar & golden triaxial boxy bulge
 * - 4 major logarithmic spiral arms (Scutum-Centaurus, Perseus, Sagittarius, Norma-Outer)
 * - Orion-Cygnus Spur passing cleanly through R_0 = 108.8 (Solar galactocentric radius)
 * - Dark dust lanes, pink H-II star-forming nebulae knots, and halo globular clusters
 */
export function createMilkyWayBarredSpiral(
  haloMaterial: THREE.ShaderMaterial,
  initialDiskPos: { x: number; y: number; z: number }
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'milkyway_3d_structure';

  const glowTex = createSoftGlowTexture('rgba(255, 246, 224, 0.95)', 'rgba(245, 190, 105, 0.32)');
  const h2Tex = createSoftGlowTexture('rgba(255, 165, 220, 0.9)', 'rgba(236, 72, 153, 0.28)');

  // 1. Sagittarius A* Core Black Hole + Accretion Ring
  const sgrBh = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 28, 28),
    new THREE.MeshBasicMaterial({ color: '#000000' })
  );
  group.add(sgrBh);

  const sgrRing = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 15.5, 48),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sgrRing.rotation.x = Math.PI / 2.25;
  group.add(sgrRing);

  // 2. Volumetric Galactic Bulge & Tilted Bar Glow
  const bulgeMat = new THREE.MeshBasicMaterial({
    color: '#ffe8b8',
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bulgeMesh = new THREE.Mesh(new THREE.SphereGeometry(18, 28, 24), bulgeMat);
  bulgeMesh.scale.set(1.65, 0.68, 0.95);
  bulgeMesh.rotation.y = 0.47; // ~27° Galactic Bar angle relative to Sun-Center line
  group.add(bulgeMesh);

  const outerBulge = new THREE.Mesh(
    new THREE.SphereGeometry(34, 24, 20),
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  outerBulge.scale.set(1.85, 0.45, 1.05);
  outerBulge.rotation.y = 0.47;
  group.add(outerBulge);

  // Volumetric Dark Matter Halo (NFW shader passed from CosmicCanvas)
  const dmHaloMesh = new THREE.Mesh(new THREE.SphereGeometry(275, 36, 36), haloMaterial);
  group.add(dmHaloMesh);

  // 3. Procedural Galactic Disk Shader Plane (soft barred-spiral stellar continuum & dust lanes)
  const diskShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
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
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float ang = atan(vUv.y, vUv.x);

        // Tilted Galactic Bar (~27 deg = 0.47 rad)
        float barAng = ang - 0.47;
        vec2 barCoord = vec2(cos(barAng), sin(barAng)) * r;
        float barShape = exp(-pow(barCoord.x / 0.24, 2.0) - pow(barCoord.y / 0.085, 2.0));

        // 4 logarithmic spiral arms + radial exponential disk
        float logR = log(max(r, 0.06));
        float armWave = cos(4.0 * ang - 10.8 * logR);
        float armMask = smoothstep(-0.2, 0.9, armWave) * smoothstep(0.14, 0.34, r);
        float dustLane = smoothstep(0.4, 0.95, cos(4.0 * ang - 10.8 * logR + 0.55)) * smoothstep(0.16, 0.4, r) * (1.0 - smoothstep(0.7, 0.96, r));

        float diskFalloff = exp(-r * 2.9) * (1.0 - smoothstep(0.76, 1.0, r));
        vec3 coreCol = vec3(1.0, 0.88, 0.62);
        vec3 armCol = vec3(0.42, 0.74, 1.0);
        vec3 warmDisk = vec3(0.92, 0.72, 0.48);

        vec3 col = mix(warmDisk, armCol, armMask * 0.72);
        col = mix(col, coreCol, clamp(barShape * 1.15 + exp(-r * 7.0), 0.0, 1.0));
        col *= (1.0 - dustLane * 0.46);

        float alpha = clamp((diskFalloff * 0.36 + barShape * 0.42 + armMask * 0.18 * (1.0 - r)) * (1.0 - smoothstep(0.82, 1.0, r)), 0.0, 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const diskPlane = new THREE.Mesh(new THREE.PlaneGeometry(520, 520, 1, 1), diskShaderMat);
  diskPlane.rotation.x = -Math.PI / 2;
  group.add(diskPlane);

  // 4. High-Density 3D Star Particles (44,000 stars: Bar + 4 Logarithmic Arms + Orion Spur + Dust Lanes + Halo)
  const rand = seededRand(202607);
  const starCount = 38000;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);

  const colCore = new THREE.Color('#fff5d6');
  const colGold = new THREE.Color('#fbbf24');
  const colArmBlue = new THREE.Color('#60a5fa');
  const colArmCyan = new THREE.Color('#38bdf8');
  const colH2Pink = new THREE.Color('#f472b6');
  const colDust = new THREE.Color('#3b2316');
  const tmpColor = new THREE.Color();

  const barAngle = 0.47;
  const cosBar = Math.cos(barAngle);
  const sinBar = Math.sin(barAngle);
  const maxR = 248;

  for (let i = 0; i < starCount; i++) {
    let x = 0;
    let y = 0;
    let z = 0;

    if (i < 7500) {
      // Central Bar & Triaxial Bulge stars
      const bx = (rand() + rand() - 1) * 48;
      const bz = (rand() + rand() - 1) * 16;
      const by = (rand() + rand() + rand() - 1.5) * 10 * Math.exp(-Math.hypot(bx, bz) / 36);
      x = bx * cosBar - bz * sinBar;
      z = bx * sinBar + bz * cosBar;
      y = by;
      tmpColor.copy(colCore).lerp(colGold, Math.min(1, Math.hypot(bx, bz) / 42));
    } else if (i < 9800) {
      // Orion-Cygnus Spur (Local Arm intersecting Sun's orbit at R_0 = 108.8, angle ≈ -0.275)
      const t = rand() * 2 - 1;
      const r = 96 + t * 24;
      const baseTheta = -0.275 + t * 0.34;
      const spread = (rand() - 0.5) * 8.5;
      x = Math.cos(baseTheta) * (r + spread);
      z = Math.sin(baseTheta) * (r + spread);
      y = (rand() - 0.5) * 3.8;
      tmpColor.copy(rand() > 0.22 ? colArmCyan : colH2Pink);
    } else if (i < 11500) {
      // Halo Globular Clusters & Old Halo Stars
      const r = 25 + Math.pow(rand(), 0.7) * 210;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      x = r * Math.sin(phi) * Math.cos(theta);
      y = r * Math.cos(phi) * 0.65;
      z = r * Math.sin(phi) * Math.sin(theta);
      tmpColor.copy(colGold).lerp(colCore, 0.5);
    } else {
      // 4 Logarithmic Spiral Arms (Scutum-Centaurus, Perseus, Sagittarius, Norma-Outer)
      const armIdx = i % 4;
      const isMajorArm = armIdx === 0 || armIdx === 2;
      const rNorm = 0.08 + 0.92 * Math.pow(rand(), 1.15);
      const r = 24 + rNorm * (maxR - 24);
      const pitch = 2.65; // logarithmic wind factor
      const armBaseOffset = barAngle + (armIdx * Math.PI) / 2;
      const spiralTheta = armBaseOffset + pitch * Math.log(r / 24);
      const scatter = (rand() + rand() - 1) * (0.14 + rNorm * 0.28) * (isMajorArm ? 0.9 : 1.15);
      const theta = spiralTheta + scatter;

      x = Math.cos(theta) * r;
      z = Math.sin(theta) * r;
      y = (rand() - 0.5) * (10.5 * Math.exp(-rNorm * 1.65) + 1.8);

      const isInnerDust = scatter < -0.11 && rand() > 0.42;
      const isH2Knot = Math.abs(scatter) < 0.06 && rand() > 0.87;

      if (isInnerDust) {
        tmpColor.copy(colDust);
      } else if (isH2Knot) {
        tmpColor.copy(colH2Pink);
      } else {
        const blueWeight = Math.min(1, rNorm * 1.15);
        tmpColor.copy(colGold).lerp(isMajorArm ? colArmCyan : colArmBlue, blueWeight);
      }
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const starMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 2.1,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(starGeo, starMat));

  // 5. H-II Star-Forming Nebulae Knots along Spiral Arms
  const h2Count = 260;
  const h2Pos = new Float32Array(h2Count * 3);
  for (let i = 0; i < h2Count; i++) {
    const armIdx = i % 4;
    const r = 36 + rand() * 175;
    const theta = barAngle + (armIdx * Math.PI) / 2 + 2.65 * Math.log(r / 24) + (rand() - 0.5) * 0.16;
    h2Pos[i * 3] = Math.cos(theta) * r;
    h2Pos[i * 3 + 1] = (rand() - 0.5) * 2.2;
    h2Pos[i * 3 + 2] = Math.sin(theta) * r;
  }
  const h2Geo = new THREE.BufferGeometry();
  h2Geo.setAttribute('position', new THREE.BufferAttribute(h2Pos, 3));
  const h2Mat = new THREE.PointsMaterial({
    map: h2Tex,
    size: 7.5,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(h2Geo, h2Mat));

  // 6. Solar Galactic Orbit Ring (230 Myr Sun Orbit around Sagittarius A*)
  const solarOrbitGeo = new THREE.RingGeometry(108.2, 109.4, 128);
  const solarOrbitMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const solarOrbitMesh = new THREE.Mesh(solarOrbitGeo, solarOrbitMat);
  solarOrbitMesh.name = 'solar_galactic_orbit_ring';
  solarOrbitMesh.rotation.x = Math.PI / 2;
  group.add(solarOrbitMesh);

  // 7. Orion Spur Solar Beacon
  const spurBeaconGroup = new THREE.Group();
  spurBeaconGroup.name = 'orion_spur_beacon_group';

  const spurBeacon = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 4.4, 32),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  spurBeacon.rotation.x = Math.PI / 2;
  spurBeaconGroup.add(spurBeacon);

  const innerBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 1.3, 24),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    })
  );
  innerBeacon.rotation.x = Math.PI / 2;
  spurBeaconGroup.add(innerBeacon);

  spurBeaconGroup.position.set(initialDiskPos.x, initialDiskPos.y, initialDiskPos.z);
  group.add(spurBeaconGroup);

  group.rotation.x = Math.PI / 6;
  group.rotation.z = Math.PI / 12;

  return group;
}

/**
 * Voyager 1 & Voyager 2 Composite 3D Spacecraft Model
 * Features: 3.7m parabolic High-Gain Antenna dish, decagonal bus with Golden Record,
 * 3-cylinder MHW-RTG boom, 13m magnetometer lattice boom, scan platform, twin plasma wave whips.
 */
export function createVoyager3DModel(scale = 0.28, isVoyager2 = false): THREE.Group {
  const root = new THREE.Group();

  const dishWhiteMat = new THREE.MeshStandardMaterial({
    color: '#e8eef6',
    roughness: 0.38,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const busDarkMat = new THREE.MeshStandardMaterial({
    color: '#1e2533',
    roughness: 0.55,
    metalness: 0.55,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.22,
    metalness: 0.92,
    emissive: '#422c03',
    emissiveIntensity: 0.35,
  });
  const strutMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.35,
    metalness: 0.8,
  });

  // 1. Parabolic High-Gain Antenna (HGA) 3.7m dish using LatheGeometry
  const dishPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const r = (i / 14) * 1.45;
    const y = (r * r) * 0.24;
    dishPts.push(new THREE.Vector2(r, y));
  }
  const dishMesh = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 32), dishWhiteMat);
  dishMesh.position.y = 0.25;
  root.add(dishMesh);

  // Sub-reflector & 3 tripod struts
  const subReflector = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.14, 16), strutMat);
  subReflector.position.y = 1.15;
  root.add(subReflector);

  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), strutMat);
    strut.position.set(Math.cos(ang) * 0.55, 0.72, Math.sin(ang) * 0.55);
    strut.rotation.z = Math.cos(ang) * 0.52;
    strut.rotation.x = -Math.sin(ang) * 0.52;
    root.add(strut);
  }

  // 2. Decagonal Bus & Iconic 24k Golden Record mounted on side
  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.42, 10), busDarkMat);
  bus.position.y = 0.02;
  root.add(bus);

  const goldenRecord = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24), goldMat);
  goldenRecord.rotation.z = Math.PI / 2;
  goldenRecord.position.set(0.68, 0.02, 0);
  root.add(goldenRecord);

  // 3. MHW-RTG Power Boom (left)
  const rtgBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 8), strutMat);
  rtgBoom.rotation.z = Math.PI / 2;
  rtgBoom.position.set(-1.35, -0.05, 0.3);
  rtgBoom.rotation.y = 0.25;
  root.add(rtgBoom);

  const rtgCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 12), busDarkMat);
  rtgCyl.rotation.z = Math.PI / 2;
  rtgCyl.position.set(-2.35, -0.05, 0.55);
  rtgCyl.rotation.y = 0.25;
  root.add(rtgCyl);

  // 4. 13m Magnetometer Boom (long thin lattice mast)
  const magBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 4.4, 6), strutMat);
  magBoom.rotation.z = -Math.PI / 2;
  magBoom.rotation.y = -0.35;
  magBoom.position.set(2.3, -0.08, -0.75);
  root.add(magBoom);

  // 5. Optical Scan Platform (instruments arm)
  const scanArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8), strutMat);
  scanArm.rotation.x = Math.PI / 2;
  scanArm.position.set(0.15, -0.08, 1.0);
  root.add(scanArm);

  const cameraBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.42), busDarkMat);
  cameraBox.position.set(0.15, -0.08, 1.68);
  root.add(cameraBox);

  // 6. Twin V-shaped Plasma Wave (PWS) Whip Antennas
  [-1, 1].forEach((side) => {
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 2.8, 6), goldMat);
    whip.position.set(side * 0.95, -0.65, -0.85);
    whip.rotation.z = side * 0.65;
    whip.rotation.x = -0.55;
    root.add(whip);
  });

  // Subtle cyan radio beacon halo
  const beaconMat = new THREE.MeshBasicMaterial({
    color: isVoyager2 ? '#38bdf8' : '#2fdbc4',
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconRing = new THREE.Mesh(new THREE.RingGeometry(1.65, 1.82, 32), beaconMat);
  beaconRing.rotation.x = Math.PI / 2;
  root.add(beaconRing);

  root.scale.setScalar(scale);
  return root;
}

/**
 * Dynamic Comet 3D Group (Nucleus + Coma + Anti-Solar Ion Tail & Dust Tail)
 */
export interface CometModelHandle {
  group: THREE.Group;
  ionTail: THREE.Mesh;
  dustTail: THREE.Mesh;
  comaGlow: THREE.Mesh;
  updateAntiSolarTails: (sunWorld: THREE.Vector3, cometWorld: THREE.Vector3, helioUnits: number) => void;
}

const _dirAwaySun = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quatIon = new THREE.Quaternion();
const _quatDust = new THREE.Quaternion();
const _dustAxis = new THREE.Vector3();

export function createComet3DModel(id: string, colorHex: string, baseSize: number): CometModelHandle {
  const group = new THREE.Group();

  // 1. Craggy bi-lobed or irregular icy nucleus
  const nucGeo = new THREE.IcosahedronGeometry(baseSize * 0.95, 2);
  const posAttr = nucGeo.attributes.position;
  const rand = seededRand(id.length * 131 + 17);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const lobe = id === 'comet67p' ? 0.72 + 0.38 * Math.abs(Math.sin(x * 8.5)) : 0.85 + 0.28 * Math.sin(x * 5.2 + y * 4.1);
    const jitter = 0.9 + rand() * 0.22;
    posAttr.setXYZ(i, x * 1.35 * lobe * jitter, y * 0.82 * jitter, z * 0.9 * jitter);
  }
  nucGeo.computeVertexNormals();

  const nucleus = new THREE.Mesh(
    nucGeo,
    new THREE.MeshStandardMaterial({
      color: '#525b68',
      roughness: 0.88,
      metalness: 0.05,
      emissive: colorHex,
      emissiveIntensity: 0.18,
    })
  );
  group.add(nucleus);

  // 2. Sublimating Cyan Coma Envelope
  const comaGlow = new THREE.Mesh(
    new THREE.SphereGeometry(baseSize * 2.9, 24, 20),
    new THREE.MeshBasicMaterial({
      color: id === 'halley' ? '#67e8f9' : colorHex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(comaGlow);

  // 3. Type I Ion Plasma Tail (straight blue-cyan jet pointing strictly anti-solar)
  const ionLen = baseSize * 22;
  const ionGeo = new THREE.ConeGeometry(baseSize * 1.45, ionLen, 16, 1, true);
  ionGeo.translate(0, ionLen * 0.5, 0);
  const ionMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#38bdf8') },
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
      uniform vec3 uColor;
      void main() {
        float alpha = pow(vUv.y, 1.4) * 0.65;
        gl_FragColor = vec4(uColor * 1.3, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ionTail = new THREE.Mesh(ionGeo, ionMat);
  group.add(ionTail);

  // 4. Type II Dust Tail (broader warm golden-white plume slightly lagging anti-solar vector)
  const dustLen = baseSize * 17;
  const dustGeo = new THREE.ConeGeometry(baseSize * 2.5, dustLen, 16, 1, true);
  dustGeo.translate(0, dustLen * 0.5, 0);
  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#fde68a') },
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
      uniform vec3 uColor;
      void main() {
        float alpha = pow(vUv.y, 1.65) * 0.42;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dustTail = new THREE.Mesh(dustGeo, dustMat);
  group.add(dustTail);

  const updateAntiSolarTails = (sunWorld: THREE.Vector3, cometWorld: THREE.Vector3, helioUnits: number) => {
    _dirAwaySun.subVectors(cometWorld, sunWorld);
    if (_dirAwaySun.lengthSq() < 1e-8) {
      _dirAwaySun.set(1, 0, 0);
    } else {
      _dirAwaySun.normalize();
    }

    _quatIon.setFromUnitVectors(_upVec, _dirAwaySun);
    ionTail.quaternion.copy(_quatIon);

    // Dust tail lags anti-solar direction by ~16 deg laterally
    _dustAxis.copy(_dirAwaySun);
    _quatDust.setFromAxisAngle(_upVec, 0.28);
    _dustAxis.applyQuaternion(_quatDust).normalize();
    _quatDust.setFromUnitVectors(_upVec, _dustAxis);
    dustTail.quaternion.copy(_quatDust);

    // Stronger sublimation when comet nears perihelion
    const activityScale = THREE.MathUtils.clamp(28 / Math.max(helioUnits, 7), 0.35, 1.75);
    ionTail.scale.set(1, activityScale, 1);
    dustTail.scale.set(1, activityScale * 0.92, 1);
    comaGlow.scale.setScalar(0.85 + activityScale * 0.35);
  };

  return { group, ionTail, dustTail, comaGlow, updateAntiSolarTails };
}

/**
 * Saturn Ring Texture & Composite Planet Builder
 */
export function createSaturnRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, 'rgba(180, 165, 140, 0.0)');
  grad.addColorStop(0.08, 'rgba(165, 145, 120, 0.25)'); // C Ring
  grad.addColorStop(0.24, 'rgba(232, 212, 172, 0.85)'); // B Ring inner
  grad.addColorStop(0.48, 'rgba(245, 232, 200, 0.95)'); // B Ring outer
  grad.addColorStop(0.53, 'rgba(18, 22, 32, 0.05)');    // Cassini Division
  grad.addColorStop(0.58, 'rgba(218, 198, 160, 0.78)'); // A Ring
  grad.addColorStop(0.78, 'rgba(195, 180, 150, 0.65)'); // Encke gap hint
  grad.addColorStop(0.88, 'rgba(210, 196, 175, 0.22)'); // F Ring
  grad.addColorStop(1.0, 'rgba(200, 190, 170, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSaturnModel(size: number, bodyTexture: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(size, 32, 28),
    new THREE.MeshStandardMaterial({ map: bodyTexture, roughness: 0.58 })
  );
  sphere.scale.set(1, 0.91, 1); // Saturn's strong oblateness
  g.add(sphere);

  const ringTex = createSaturnRingTexture();
  const innerR = size * 1.25;
  const outerR = size * 2.38;
  const ringGeo = new THREE.RingGeometry(innerR, outerR, 72);
  // Radial UVs so gradient maps from innerR (u=0) to outerR (u=1)
  const pos = ringGeo.attributes.position;
  const uv = ringGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
  }
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      map: ringTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.rotation.z = 0.466; // 26.7° axial obliquity
  return g;
}

export function createUranusModel(size: number): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(size, 28, 24),
    new THREE.MeshStandardMaterial({ color: '#9fd6e8', roughness: 0.45 })
  );
  g.add(sphere);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(size * 1.48, size * 1.68, 48),
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.rotation.z = 1.706; // 97.8° extreme axial tilt
  return g;
}

export type SimpleSpacecraftKind =
  | 'hubble'
  | 'iss'
  | 'parker'
  | 'newhorizons'
  | 'juno'
  | 'pioneer10'
  | 'artemis2'
  | 'starship_hls'
  | 'capstone'
  | 'escapade'
  | 'starship_mars'
  | 'methane_sat'
  | 'rocketlab_electron'
  | 'spacex_starlink';

export function createSimpleSpacecraftModel(kind: SimpleSpacecraftKind, scale: number): THREE.Group {
  const g = new THREE.Group();
  const foilGold = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.88, roughness: 0.25 });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#d8e1ec', metalness: 0.72, roughness: 0.3 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.9, roughness: 0.2 });
  const panelBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.45, roughness: 0.35, emissive: '#0c2357', emissiveIntensity: 0.35 });
  const darkCarbon = new THREE.MeshStandardMaterial({ color: '#1e2430', metalness: 0.3, roughness: 0.75 });
  const emeraldNZ = new THREE.MeshStandardMaterial({ color: '#10b981', metalness: 0.4, roughness: 0.35, emissive: '#064e3b', emissiveIntensity: 0.3 });

  if (kind === 'hubble') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.5, 16), silverMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.45), panelBlue);
      wing.position.set(side * 1.05, 0, 0);
      g.add(wing);
    });
  } else if (kind === 'iss') {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.14), silverMat);
    g.add(truss);
    const hab = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 12), silverMat);
    hab.rotation.x = Math.PI / 2;
    g.add(hab);
    [-1.35, -0.95, 0.95, 1.35].forEach((xPos) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 1.45), foilGold);
      wing.position.set(xPos, 0, 0);
      g.add(wing);
    });
  } else if (kind === 'parker') {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 6), darkCarbon);
    shield.rotation.x = Math.PI / 2;
    shield.position.z = 0.4;
    g.add(shield);
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.75, 6), foilGold);
    bus.rotation.x = Math.PI / 2;
    bus.position.z = -0.05;
    g.add(bus);
  } else if (kind === 'juno') {
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 6), foilGold);
    g.add(vault);
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.48), panelBlue);
      blade.position.set(Math.cos(ang) * 1.25, 0, Math.sin(ang) * 1.25);
      blade.rotation.y = -ang;
      g.add(blade);
    }
  } else if (kind === 'starship_hls' || kind === 'starship_mars') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.85, 18), steelMat);
    g.add(hull);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 18), steelMat);
    nose.position.y = 1.28;
    g.add(nose);
    [-1, 1].forEach((side) => {
      const aftFlap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.04), darkCarbon);
      aftFlap.position.set(side * 0.42, -0.58, 0);
      g.add(aftFlap);
      const fwdFlap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.04), darkCarbon);
      fwdFlap.position.set(side * 0.32, 0.78, 0);
      g.add(fwdFlap);
    });
  } else if (kind === 'artemis2') {
    const capsule = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.48, 18), silverMat);
    capsule.position.y = 0.42;
    g.add(capsule);
    const esm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.6, 16), darkCarbon);
    esm.position.y = -0.12;
    g.add(esm);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.28), panelBlue);
      wing.position.set(Math.cos(ang) * 0.85, -0.15, Math.sin(ang) * 0.85);
      wing.rotation.y = -ang;
      g.add(wing);
    }
  } else if (kind === 'capstone' || kind === 'escapade' || kind === 'rocketlab_electron' || kind === 'methane_sat') {
    const bus = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.48, 8),
      kind === 'methane_sat' ? emeraldNZ : darkCarbon
    );
    g.add(bus);
    const photonRing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), foilGold);
    photonRing.position.y = -0.22;
    g.add(photonRing);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.04, 0.38), panelBlue);
      wing.position.set(side * 0.92, 0.04, 0);
      g.add(wing);
    });
  } else if (kind === 'spacex_starlink') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 16), steelMat);
    g.add(trunk);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.4, 16), silverMat);
    nose.position.y = 0.56;
    g.add(nose);
    [-1, 1].forEach((side) => {
      const array = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.03, 0.36), panelBlue);
      array.position.set(side * 0.92, -0.05, 0);
      g.add(array);
    });
  } else {
    // New Horizons & Pioneer 10 dish probes
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.25, 24, 1, true), silverMat);
    dish.rotation.x = Math.PI;
    g.add(dish);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.32, 6), foilGold);
    body.position.y = -0.22;
    g.add(body);
    const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), darkCarbon);
    rtg.rotation.z = Math.PI / 2;
    rtg.position.set(0.72, -0.22, 0);
    g.add(rtg);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Instanced Asteroid Belt (2.2-3.2 AU) and Kuiper Belt (32-48 AU)
 */
export function createSolarDebrisBelts(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'solar_debris_belts';
  const rand = seededRand(9941);
  const dummy = new THREE.Object3D();

  // Main Asteroid Belt (compressed scene radii ~13.2 to ~17.4 around Mars-Jupiter gap)
  const mainCount = 1100;
  const rockGeo = new THREE.DodecahedronGeometry(0.085, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#9a9086', roughness: 0.9 });
  const mainBelt = new THREE.InstancedMesh(rockGeo, rockMat, mainCount);

  for (let i = 0; i < mainCount; i++) {
    const au = 2.15 + rand() * 1.1;
    const r = 12 * Math.pow(au, 0.55);
    const theta = rand() * Math.PI * 2;
    dummy.position.set(Math.cos(theta) * r, (rand() - 0.5) * 1.15, Math.sin(theta) * r);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.55 + rand() * 1.1);
    dummy.updateMatrix();
    mainBelt.setMatrixAt(i, dummy.matrix);
  }
  mainBelt.instanceMatrix.needsUpdate = true;
  group.add(mainBelt);

  // Kuiper Belt (32 to 48 AU -> compressed radii ~80.8 to ~101)
  const kuiperCount = 1000;
  const iceGeo = new THREE.OctahedronGeometry(0.11, 0);
  const iceMat = new THREE.MeshStandardMaterial({ color: '#9fc5de', roughness: 0.72 });
  const kuiperBelt = new THREE.InstancedMesh(iceGeo, iceMat, kuiperCount);

  for (let i = 0; i < kuiperCount; i++) {
    const au = 32 + rand() * 16;
    const r = 12 * Math.pow(au, 0.55);
    const theta = rand() * Math.PI * 2;
    dummy.position.set(Math.cos(theta) * r, (rand() - 0.5) * 3.8, Math.sin(theta) * r);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.6 + rand() * 1.25);
    dummy.updateMatrix();
    kuiperBelt.setMatrixAt(i, dummy.matrix);
  }
  kuiperBelt.instanceMatrix.needsUpdate = true;
  group.add(kuiperBelt);

  return group;
}

/**
 * Distinct 3D marker model for Earth Near-Miss Asteroids & Meteoroid Streams
 */
export function createNearMissMarkerModel(
  id: string,
  colorHex: string,
  baseSize: number
): THREE.Group {
  const g = new THREE.Group();
  const isStream = id === 'perseids';

  const coreGeo = new THREE.DodecahedronGeometry(baseSize * (isStream ? 1.1 : 1.0), 1);
  const posAttr = coreGeo.attributes.position;
  const rand = seededRand(id.length * 73 + 11);
  for (let i = 0; i < posAttr.count; i++) {
    const j = 0.84 + rand() * 0.34;
    posAttr.setXYZ(i, posAttr.getX(i) * 1.25 * j, posAttr.getY(i) * 0.85 * j, posAttr.getZ(i) * j);
  }
  coreGeo.computeVertexNormals();

  const coreMat = new THREE.MeshStandardMaterial({
    color: '#7c6f64',
    roughness: 0.78,
    metalness: 0.15,
    emissive: colorHex,
    emissiveIntensity: 0.32,
  });
  g.add(new THREE.Mesh(coreGeo, coreMat));

  const glowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: isStream ? 0.55 : 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(baseSize * 2.2, 16, 14), glowMat));

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(baseSize * 2.5, baseSize * 2.95, 28),
    ringMat
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  if (isStream) {
    const streakCount = 48;
    const streakPts = new Float32Array(streakCount * 3);
    for (let i = 0; i < streakCount; i++) {
      streakPts[i * 3] = (rand() - 0.5) * baseSize * 18;
      streakPts[i * 3 + 1] = (rand() - 0.5) * baseSize * 4;
      streakPts[i * 3 + 2] = (rand() - 0.5) * baseSize * 10;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPts, 3));
    const streakMat = new THREE.PointsMaterial({
      color: '#bae6fd',
      size: baseSize * 1.25,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    g.add(new THREE.Points(streakGeo, streakMat));
  }

  return g;
}

