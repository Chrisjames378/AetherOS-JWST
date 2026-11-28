import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { Compass } from 'lucide-react';

interface GimbalHUDProps {
  currentTimeMs: number;
  pitchDeg?: number;
  yawDeg?: number;
  rollDeg?: number;
  targetLabel?: string;
}

export const GimbalHUD: React.FC<GimbalHUDProps> = ({
  currentTimeMs,
  pitchDeg = 14.2,
  yawDeg = 182.4,
  rollDeg = 6.8,
  targetLabel = 'L2 Boresight',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gimbalGroupRef = useRef<THREE.Group | null>(null);
  const attitudeRef = useRef({ currentTimeMs, pitchDeg, yawDeg, rollDeg });
  attitudeRef.current = { currentTimeMs, pitchDeg, yawDeg, rollDeg };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 88;
    const height = container.clientHeight || 88;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.4);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const gimbalGroup = new THREE.Group();

    const ringGeo = new THREE.RingGeometry(1.18, 1.24, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    gimbalGroup.add(ringMesh);

    const galRingGeo = new THREE.RingGeometry(1.18, 1.24, 32);
    const galRingMat = new THREE.MeshBasicMaterial({
      color: '#e3a23b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48,
    });
    const galRingMesh = new THREE.Mesh(galRingGeo, galRingMat);
    galRingMesh.rotation.y = Math.PI / 2;
    gimbalGroup.add(galRingMesh);

    const axesHelper = new THREE.AxesHelper(1.05);
    gimbalGroup.add(axesHelper);

    const coneGeo = new THREE.ConeGeometry(0.12, 0.38, 16);
    const coneMat = new THREE.MeshBasicMaterial({ color: '#2fdbc4' });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.set(0, 0, 1.08);
    coneMesh.rotation.x = Math.PI / 2;
    gimbalGroup.add(coneMesh);

    scene.add(gimbalGroup);
    gimbalGroupRef.current = gimbalGroup;

    let animId = 0;
    const animate = () => {
      const a = attitudeRef.current;
      if (gimbalGroupRef.current) {
        const targetX = (a.pitchDeg * Math.PI) / 180;
        const targetY = (a.yawDeg * Math.PI) / 180;
        const targetZ = (a.rollDeg * Math.PI) / 180;
        gimbalGroupRef.current.rotation.x += (targetX - gimbalGroupRef.current.rotation.x) * 0.1;
        gimbalGroupRef.current.rotation.y += (targetY - gimbalGroupRef.current.rotation.y) * 0.1;
        gimbalGroupRef.current.rotation.z += (targetZ - gimbalGroupRef.current.rotation.z) * 0.1;
      }

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      ringGeo.dispose();
      ringMat.dispose();
      galRingGeo.dispose();
      galRingMat.dispose();
      coneGeo.dispose();
      coneMat.dispose();
      axesHelper.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="pointer-events-auto absolute bottom-3 right-3 sm:right-4 z-20 flex flex-col items-end font-mono text-[10px] text-fg select-none">
      <div className="bg-surface/95 p-2 rounded-lg border border-line shadow-2xl flex items-center gap-2">
        <div ref={containerRef} className="w-20 h-20 relative flex items-center justify-center">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-[8px] text-muted font-bold">
            <span className="absolute top-0.5 text-signal">G-N</span>
            <span className="absolute bottom-0.5 text-flare">E-S</span>
            <span className="absolute left-0.5 text-sky-400">W</span>
            <span className="absolute right-0.5 text-sky-400">E</span>
          </div>
        </div>

        <div className="space-y-0.5 pr-1 border-l border-line/60 pl-2 min-w-[118px]">
          <div className="flex items-center gap-1 font-bold text-signal border-b border-line/40 pb-0.5 uppercase tracking-wider truncate max-w-[124px]">
            <Compass className="w-3 h-3 shrink-0" />
            <span className="truncate">{targetLabel}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">Pitch:</span>
            <span className="font-bold text-fg">{pitchDeg >= 0 ? '+' : ''}{pitchDeg.toFixed(1)}°</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">Yaw:</span>
            <span className="font-bold text-fg">{yawDeg.toFixed(1)}°</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">Roll:</span>
            <span className="font-bold text-fg">{rollDeg >= 0 ? '+' : ''}{rollDeg.toFixed(1)}°</span>
          </div>
          <div className="flex justify-between gap-2 text-flare">
            <span className="text-muted">Ecliptic:</span>
            <span className="font-bold">23.4°</span>
          </div>
        </div>
      </div>
    </div>
  );
};
